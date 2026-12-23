// Zeichnen: stellt einen Zustand in 3/4-Sicht (schräg von oben) auf einem Canvas dar.
// Die Bilder (32×32 bzw. 16×16 Pixel) werden ganzzahlig vergrößert: SKALIERUNG = 2, also 64×64 px pro Bild.
// Fehlt ein Bild (noch nicht geladen / nicht vorhanden), wird die einfache Form gezeichnet.
if (typeof Bewegung === "undefined" && typeof require !== "undefined") globalThis.Bewegung = require("./bewegung.js"); // Node (Tests); im Browser lädt index.html das Skript
if (typeof Rahmen === "undefined" && typeof require !== "undefined") globalThis.Rahmen = require("./rahmen.js");
if (typeof Bildschirme === "undefined" && typeof require !== "undefined") globalThis.Bildschirme = require("./bildschirme.js");
const Zeichnen = {
  SKALIERUNG: 2,  // Vergrößerung der Pixel-Art (nur ganze Zahlen, sonst wird es unscharf)
  KACHEL_B: 64,   // Breite einer Kachel in px (32 Bildpixel × 2)
  KACHEL_H: 48,   // Höhe der Grundfläche in px (die oberen 24 Bildpixel des Bodenbilds)
  WAND_H: 16,     // so weit ragt ein 64×64-Bild von Wand/Tisch über die Grundfläche hinaus
  SOCKEL_OBEN: 12,  // unterste Randwand: Höhe der Oberseite in px (niedrig, damit die Figur sichtbar bleibt)
  SOCKEL_VORN: 20,  // unterste Randwand: Höhe der Vorderseite in px
  // Mauer von oben (#100): dunkle Fläche mit umlaufender heller Kante. Farben wie die oberen acht Zeilen der Wandbilder, damit Kante und Vorderseite nahtlos zusammenpassen.
  MAUER: { flaeche: "#2b2740", kontur: "#241c32", licht: "#daf1e3", mitte: "#b3d4d5", schatten: "#81a8c0", tief: "#5376a3" },

  // Maße der Figur in px (vom Fußpunkt aus nach oben)
  KOERPER_OBEN: 32,   // Oberkante des Körpers
  KOERPER_H: 30,      // Höhe des Körpers
  KOERPER_RUND: 8,    // Rundung der Körper-Ecken
  KOPF_MITTE: 40,     // Mitte des Kopfes

  GESCHOSS_HOEHE: 16, // Flughöhe des Geschosses über dem Boden in px
  FIGUR_FUSS: 2,      // so viele Bildpixel sind unter den Füßen des Figurbilds noch frei
  SCHRITT_LAENGE: 0.4, // so weit (in Kacheln) läuft die Figur pro Laufbild

  // Merker der Zeichen-Schicht (nicht im Kern): Richtung und Laufweg je Figur
  merker: [],
  merkerGegner: {}, // dasselbe für Gegner (nach id)
  jetzt: 0,         // der Tick des Zustands, der gerade gezeichnet wird
  fliegerBilder: {}, // vorgerechnete Papierflieger je Geschoss-Muster (Farbe und Leuchten)

  // Farben (Schul-Look): Linoleumboden, helle Wände, Holztische
  farben: {
    boden1: "#8fa7a3", boden2: "#98b0ac", fuge: "rgba(0,0,0,0.12)",
    wand: { oben: "#ece8dc", vorn: "#c4bda8", kante: "#a39b84" },
    tisch: { oben: "#c99a62", vorn: "#8f6538", kante: "#6e4c2a" },
    "tuer-zu": { oben: "#a8703c", vorn: "#7a4e28", kante: "#4d311a" },  // Ersatzform: braune Tür
    "tuer-auf": { oben: "#2c2438", vorn: "#1c1626", kante: "#0f0b16" }, // Ersatzform: dunkler Durchgang
    schatten: "rgba(0,0,0,0.35)",
    papier: "#f7f4ea", papierRand: "#8a8576",
    koerper: "#3b6fc4", koerperRand: "#24457f", kopf: "#f0c9a0", kopfRand: "#a97b4f",
  },

  // Sichtfeld (#82): so viele Kacheln zeigt der Bildschirm (wie Kern.SICHT); größere Räume scrollen mit der Kamera (js/kamera.js).
  SICHT: { breite: 20, hoehe: 12 },
  kamera: { x: 0, y: 0 }, // Kamera des zuletzt gezeichneten Bildes in Kacheln (linke obere Ecke des Ausschnitts); die Eingabe rechnet damit Bildschirm -> Raum

  // Benötigte Canvas-Größe für einen Raum: das Sichtfeld (#82), bei kleineren Räumen der Raum selbst.
  groesse(raum) {
    return this.weltGroesse({ breite: Math.min(raum.breite, this.SICHT.breite), hoehe: Math.min(raum.hoehe, this.SICHT.hoehe) });
  },
  // Größe des ganzen Raums in px. Die unterste Reihe ist nur ein niedriger Sockel (siehe `block`), nicht eine volle Kachel hoch.
  weltGroesse(raum) {
    const sockel = this.SOCKEL_OBEN + this.SOCKEL_VORN;
    return { breite: raum.breite * this.KACHEL_B, hoehe: (raum.hoehe - 1) * this.KACHEL_H + this.WAND_H + sockel };
  },

  // Kamera für dieses Bild (#82, nur Anzeige): folgt weich der eigenen Figur (huelle.meineFigur, online) oder der Mitte aller Figuren (ein Bildschirm).
  // In einem neuen Raum (oder nach einem Sprung) steht sie sofort am Ziel. Liefert die Kamera in Kacheln.
  kameraSchritt(zustand, huelle) {
    if (typeof Kamera === "undefined") return { x: 0, y: 0 };
    const raum = zustand.raum, spieler = zustand.spieler || [];
    const eigene = huelle && huelle.meineFigur !== undefined && spieler[huelle.meineFigur];
    const ziel = Kamera.ziel(eigene ? [eigene] : spieler, raum, this.SICHT);
    const st = zustand.stockwerk;
    const schluessel = [zustand.schule, zustand.ebene, st && st.aktuell, zustand.dunkel ? zustand.dunkel.versuch + "" + !!zustand.dunkel.ende : "", raum.breite, raum.hoehe].join("|");
    const alt = this.kameraStand && this.kameraStand.schluessel === schluessel ? this.kameraStand.k : null;
    const k = Kamera.folgen(alt && Math.abs(alt.x - ziel.x) + Math.abs(alt.y - ziel.y) < 8 ? alt : null, ziel);
    this.kameraStand = { schluessel, k };
    return k;
  },

  // Bildschirmpunkt (px) eines Raumpunkts: wie `bildschirm`, aber ohne den Kameraversatz (für Anzeigen, die fest am Bildschirm stehen).
  aufSchirm(x, y) {
    const p = this.bildschirm(x, y), v = this.versatz || { x: 0, y: 0 };
    return { x: p.x - v.x, y: p.y - v.y };
  },
  // Zeichnen im Raum (mit Kameraversatz) oder fest am Bildschirm (HUD)
  inWelt(ctx) { const d = this.dpr || 1, v = this.versatz || { x: 0, y: 0 }; ctx.setTransform(d, 0, 0, d, -v.x * d, -v.y * d); },
  amSchirm(ctx) { const d = this.dpr || 1; ctx.setTransform(d, 0, 0, d, 0, 0); },

  // Stellt Canvas-Größe passend zum Raum ein; scharf auch auf hochauflösenden Bildschirmen.
  // faktor (#79): wird die Leinwand größer angezeigt (Vollbild), so viel mehr Pixel zeichnen; die CSS-Größe bleibt die Spielgröße.
  anpassen(leinwand, raum, faktor) {
    const g = this.groesse(raum);
    const dpr = (window.devicePixelRatio || 1) * (faktor || 1);
    leinwand.width = Math.round(g.breite * dpr);
    leinwand.height = Math.round(g.hoehe * dpr);
    leinwand.style.width = g.breite + "px";
    leinwand.style.height = g.hoehe + "px";
    return dpr;
  },

  // Zeichnet den ganzen Zustand. `dpr` ist der Pixel-Faktor aus `anpassen`.
  zeichne(ctx, zustand, dpr, huelle) {
    this.nacht = typeof Nacht !== "undefined" && Nacht.aktiv(zustand); // Dark Mode (#113)
    zustand = this.abgangSchritt(zustand); // Treppe (#89): bis die Figur unten ist, das alte Stockwerk
    const { raum, spieler } = zustand;
    const geschosse = zustand.geschosse || [];
    const gegenstaende = zustand.gegenstaende || [];
    const gegner = zustand.gegner || [];
    const g = this.groesse(raum); // Bildschirm (Sichtfeld)
    ctx.setTransform(dpr || 1, 0, 0, dpr || 1, 0, 0);
    this.dpr = dpr || 1;
    ctx.imageSmoothingEnabled = false; // Pixel-Art scharf lassen
    ctx.fillStyle = "#14161c";
    ctx.fillRect(0, 0, g.breite, g.hoehe);
    // Kamera (#82): die Spielwelt wird um den Versatz verschoben gezeichnet (auf ganze Bildschirmpixel gerundet), das HUD nicht.
    // Sichtbare Kacheln: nur sie werden gezeichnet (mit einer Kachel Rand); in Räumen bis 20 × 12 ist das der ganze Raum.
    const k = this.kameraSchritt(zustand, huelle), d = this.dpr;
    this.versatz = { x: Math.round(k.x * this.KACHEL_B * d) / d, y: Math.round(k.y * this.KACHEL_H * d) / d };
    this.kamera = { x: this.versatz.x / this.KACHEL_B, y: this.versatz.y / this.KACHEL_H };
    this.LICHT = typeof Einstellungen !== "undefined" && Einstellungen.laden().licht === "aus" ? 0 : 0.3; // #106
    const stoss = this.wuchtSchritt(zustand); // Trefferwucht (#102): Wackeln; das Zielen (kamera) bleibt ruhig
    this.versatz = { x: this.versatz.x + stoss.x, y: this.versatz.y + stoss.y };
    const sicht = { i0: Math.max(0, Math.floor(this.kamera.x) - 1), i1: Math.min(raum.breite - 1, Math.ceil(this.kamera.x + this.SICHT.breite) + 1),
                    j0: Math.max(0, Math.floor(this.kamera.y) - 1), j1: Math.min(raum.hoehe - 1, Math.ceil(this.kamera.y + this.SICHT.hoehe) + 1) };
    this.inWelt(ctx);
    this.thema = this.themaVon(zustand); // Farben des Stockwerk-Themas für Boden und Wände (oder null)
    this.umg = this.umgebungVon(zustand); // Varianten und Deko des Raums (#71, nur Optik) oder null
    this.jetzt = zustand.tick || 0; // für Pulsieren und Blinken (die Zeichen-Schicht hat keine eigene Uhr)
    this.zeiger = (huelle && huelle.zeiger) || []; // Mauszeiger je Figur für die Blickrichtung (#37, nur Anzeige)
    this.figurenJetzt = spieler; // für die Blickrichtung der Endgegner (nur Anzeige, gemerkt für diesen Durchgang)
    this.raumJetzt = raum; // für die Türen der Turmuhr (#76)
    this.ballmaschine = gegner.find((e) => e.typ === "ballmaschine") || null; // bestimmt Farbe und Zeichnung der Tennisbälle

    // 1. Boden aller Kacheln (liegt unter allem anderen)
    this.bodenZeichnen(ctx, raum, this.weltGroesse(raum), dpr || 1, g); // reiner Boden aus der Zwischen-Leinwand (#73), sonst Kachel für Kachel
    for (let j = sicht.j0; j <= sicht.j1; j++) {
      for (let i = sicht.i0; i <= sicht.i1; i++) {
        if (raum.kacheln[j][i] === "t") this.treppe(ctx, i, j, zustand); // Treppe liegt wie Boden unter den Figuren
        if (raum.kacheln[j][i] === "P") this.podest(ctx, i, j); // Podest im Schatzraum (#43)
        if (raum.kacheln[j][i] === "W") this.regal(ctx, i, j); // Warenplatz im Schulkiosk (#45)
      }
    }

    if (this.nacht) Nacht.boden(this, ctx, zustand); // #113: Risse, Moos, Schutt, Lichtflecken
    if (typeof Stimmung !== "undefined") Stimmung.boden(this, ctx, zustand); // Raumereignis (#104): nasser Boden, Sonnenflecken, Zettel
    this.spiegelbilder = []; // Bilder der Figuren und Gegner für die Spiegelung im nächsten Bild

    // 1a. Teppich und roter Schein vor der Bosstür (#87), unter allen Gefahrenzeichen
    const bossTueren = this.bossTueren(zustand);
    for (const t of bossTueren) this.bossTeppich(ctx, t, raum.tuerenZu);

    // 1b. Zielstreifen der Ansturm-Gegner liegen auf dem Boden, unter allen Figuren (Trefferblitz und Bild verdecken sie nicht)
    for (const e of gegner) {
      const a = this.anlaufVon(e);
      if (a) this.zielstreifen(ctx, e, a);
    }

    // 1b2. Gefahrenflächen der neuen Gegner (Lichtkegel des Beamers, Lachen des Farbtopfs, Richtungspfeil des Basketballs) liegen auf dem Boden
    for (const e of gegner) this.gefahrflaechen(ctx, e);
    for (const e of gegner) if (e.typ === "schule") Nacht.schuleBoden(this, ctx, e); else if (e.liegt > 0) Nacht.liegtRing(this, ctx, e); // #113
    for (const pf of zustand.pfuetzen || []) { this.pfuetze(ctx, pf); this.schraffiereKreis(ctx, pf, pf.radius); } // Pfützen geplatzter Reagenzgläser (#75)

    // 1c. Helfer-Ankündigung der Glocke: Kreise auf dem Boden, die sich zuziehen, bis die Helfer erscheinen
    for (const e of gegner) {
      if (e.ruf) for (const ort of e.ruf.orte) this.helferKreis(ctx, ort, e.ruf.ticks, Kern.GEGNERTYPEN[e.typ].rufVorlauf);
    }

    // 1d. Bodenzonen (#61): Tintenfleck, Zirkelfalle, Kreidestaub liegen auf dem Boden, unter allen Figuren
    this.bodenzonen(ctx, zustand);
    this.strahlen(ctx, zustand); // Tintenstrahl (#60)

    // 1d2. Raum-Objekte (#68): Zielmarken, Attrappe, Schild, Automat
    this.raumObjekte(ctx, zustand);

    // 1e. Knalle und Blitze (#57): Ring um den Flächenschaden, gelber Zickzack des Kabelsalats (nur Darstellung)
    for (const k of zustand.knalle || []) this.knall(ctx, k);

    // 2. Zeile für Zeile von oben nach unten: erst Wände/Hindernisse der Zeile,
    //    dann die Figuren, die in dieser Zeile stehen. Weiter unten liegt also vorne.
    const sortiert = spieler
      .map((s, nr) => ({ y: s.y, raus: s.raus, zeichne: () => this.figur(ctx, s, nr) }))
      .filter((s) => !s.raus) // Koop (#98): wer ausgestiegen ist, steht nicht mehr da
      .concat(spieler.flatMap((s, nr) => Kern.begleiterPunkte(s).map((b) => ({ y: b.y, zeichne: () => this.begleiter(ctx, b, s, nr, geschosse) })))) // Begleiter (#63)
      .concat(gegner.map((e) => ({ y: e.y, zeichne: () => this.gegner(ctx, e) })))
      .concat(gegenstaende.map((d) => ({ y: d.y, zeichne: () => this.gegenstand(ctx, d) })))
      .concat(geschosse.map((g) => ({ y: g.y, zeichne: () => { this.geschoss(ctx, g); this.geschossRing(ctx, g); } })))
      .sort((a, b) => a.y - b.y);
    let naechster = 0;
    for (let j = 0; j < raum.hoehe; j++) {
      for (let i = sicht.i0; i <= sicht.i1 && j >= sicht.j0 && j <= sicht.j1; i++) {
        const zeichen = raum.kacheln[j][i];
        const unterste = j === raum.hoehe - 1;
        if (zeichen === "#") this.wand(ctx, raum, i, j);
        else if (zeichen === "o") this.hindernis(ctx, i, j);
        else if (zeichen === "q") this.gekipptesPult(ctx, i, j); // #62
        else if (zeichen === "T" && this.seitenTuer(ctx, raum, i, j)) { /* Tür links, rechts oder unten: Öffnung von oben gesehen (#100) */ }
        else if (zeichen === "T" && raum.tuerenZu && this.flurTuer(ctx, i, j, unterste)) { /* Klassentür im Flur (#89) */ }
        else if (zeichen === "T") this.block(ctx, i, j, raum.tuerenZu ? "tuer-zu" : "tuer-auf", unterste); // Tür: zu = braun, offen = dunkler Durchgang
        else if (zeichen === "X") this.ausgangstuer(ctx, i, j, raum.tuerenZu, unterste, raum);
      }
      if (this.umg) { if (j === 0) this.wandDeko(ctx); this.randDeko(ctx, j); } // Deko (#71): Wandteile nach der oberen Wand, Randteile vor den Figuren ihrer Zeile
      if (this.nacht && j === 0) Nacht.wandTeile(this, ctx, zustand); // #113
      if (this.nacht && j === 2 && zustand.dunkel.ende) Nacht.gesicht(this, ctx, zustand);
      for (const t of bossTueren) if (t.j === j) this.bossTuer(ctx, t, raum.tuerenZu); // Bosstür (#87): nach Wänden und Deko ihrer Zeile, ihre Säulen ragen über die Nachbarkacheln
      while (naechster < sortiert.length && Math.floor(sortiert[naechster].y) <= j) {
        sortiert[naechster++].zeichne();
      }
    }
    while (naechster < sortiert.length) sortiert[naechster++].zeichne(); // außerhalb des Raums, zur Sicherheit
    for (const e of gegner) if (Kern.GEGNERTYPEN[e.typ].statisch) this.uhrUeberWand(ctx, e, raum); // Zeiger der Turmuhr auch auf den Innenwänden (#88)
    for (const d of gegenstaende) if (d.preis !== undefined) this.preisschild(ctx, { ...d, preis: Kern.kioskPreisAnzeige(d.preis, spieler) }); // Preise (#45, #66) nach den Wänden: eine Wand unter dem Regal verdeckte sie sonst (#98)

    this.schnipselZeichnen(ctx); // #102: besiegte Gegner zerfallen
    if (this.nacht) { if (zustand.dunkel.ende) Nacht.ranken(this, ctx); Nacht.licht(this, ctx, zustand); Nacht.fallendes(this, ctx, zustand); } // #113
    if (typeof Stimmung !== "undefined") Stimmung.welt(this, ctx, zustand); // Raumereignis (#104): Dunkelheit, Rauch, Sonnenstrahlen

    // 3. Trefferbereiche des Nahkampfs liegen über allem
    for (const s of spieler) this.schlag(ctx, s);
    this.amSchirm(ctx);
    this.infoBoxen(ctx, zustand); // Name und Wirkung nah liegender Gegenstände und Waren (fest am Bildschirm, damit sie im Bild bleiben)
    this.inWelt(ctx);
    this.aktivWirkung(ctx, zustand); // Schockwelle, Lichtkegel (#42)
    this.notfallWirkung(ctx, zustand); // Blitz und Ring des Notfallknopfs (#58)
    // Ab hier fest am Bildschirm (HUD)
    this.amSchirm(ctx);
    if (zustand.szene && typeof Nacht !== "undefined" && zustand.phase === "spiel" && Nacht.szene(this, ctx, zustand)) return; // #113: Aufwachen
    if (typeof Stimmung !== "undefined") { Stimmung.schirm(this, ctx, zustand); Stimmung.banner(this, ctx, zustand); } // #104: Flimmern, Alarmrand und Uhr, Name des Ereignisses
    this.abgangBlende(ctx, zustand); // Stockwerkwechsel (#89): Kreisblende
    this.zeitlupeRand(ctx, zustand); // Zeitlupe (#42): blauer Rand
    this.randHinweise(ctx, zustand, huelle); // #82: Pfeile zu Figuren und Hinweise auf schießende Gegner außerhalb des Bildes
    this.phasenAnsage(ctx, zustand);
    this.endgegnerBalken(ctx, zustand);
    this.bossAuftritt(ctx, zustand); // #110
    const meine = this.meineFigur(huelle);
    const ich = spieler[meine] || spieler[0]; // Anzeigen ohne Kasten auf den Wandstreifen (#115): oben Herzen und Stufe, unten eine Reihe Symbole
    this.herzen(ctx, ich, zustand);
    this.erfahrungsleiste(ctx, ich, zustand);
    this.symbolLeiste(ctx, zustand, ich, g);
    this.minikarte(ctx, zustand);
    this.partnerHerzen(ctx, zustand, meine); // Koop: Herzen der Mitspieler, klein (#92)
    this.gegenstandsMeldung(ctx, zustand);
    this.bossRushTafel(ctx, zustand); // Boss Rush (#96): Pause zwischen zwei Kämpfen
    this.zeichneMeldung(ctx, zustand, huelle); // Titel, Pause, Run vorbei: Abdunklung und Schrift darüber
    this.wahlkarten(ctx, zustand, meine); // Stufenaufstieg: drei Karten zur Wahl
    this.werteUebersicht(ctx, zustand, huelle); // Tab gedrückt (oder Knopf): Werte der Figur(en), das Spiel läuft weiter
  },

  // === Trefferwucht (#102): Vergleich mit dem zuletzt gezeichneten Zustand (js/wucht.js); alles nur Anzeige ===
  wuchtSchritt(zustand) {
    const null_ = { x: 0, y: 0 };
    if (typeof Wucht === "undefined" || !zustand.stockwerk) return null_;
    const alt = this.wuchtAlt, tick = zustand.tick || 0;
    this.wuchtAlt = zustand;
    if (!alt || Wucht.ort(alt) !== Wucht.ort(zustand) || tick < alt.tick - 60) { this.schnipsel = []; this.wackel = null; this.zerfallen = new Set(); return null_; } // neuer Raum, neuer Lauf
    const e = Wucht.ereignisse(alt, zustand);
    for (const g of e.besiegt) {
      if (this.zerfallen.has(g.id)) continue; // im Koop rechnet das Spiel manchmal kurz zurück: jeder Gegner zerfällt nur einmal
      this.zerfallen.add(g.id);
      const typ = Kern.GEGNERTYPEN[g.typ];
      this.schnipsel.push({ ...g, gross: !!typ.endgegner, seit: tick, bild: Bilder.holen(typ.bild.split("/")[1]), farben: ["#fbf6e4", typ.farbe || "#cfe6f5", "#e9dfc3", "#cfe6f5"] });
    }
    this.schnipsel = this.schnipsel.filter((s) => tick >= s.seit && tick - s.seit < Wucht.LEBEN).slice(-14);
    const art = e.endgegner ? "endgegner" : e.getroffen ? "getroffen" : e.besiegt.length ? "besiegt" : e.schlag ? "schlag" : null;
    if (art && (!this.wackel || tick >= this.wackel.seit + this.wackel.dauer || Wucht.STAERKE[art][0] > this.wackel.stark)) this.wackel = { seit: tick, stark: Wucht.STAERKE[art][0], dauer: Wucht.STAERKE[art][1] };
    return this.ruhig() ? null_ : Wucht.wackeln(this.wackel, tick);
  },
  ruhig() { return typeof Einstellungen !== "undefined" && Einstellungen.ruhig(); }, // „Weniger Bewegung“ (#106)
  schnipselZeichnen(ctx) {
    if (!this.schnipsel || !this.schnipsel.length || this.ruhig()) return;
    ctx.save();
    for (const s of this.schnipsel) {
      const p = this.bildschirm(s.x, s.y);
      Wucht.schnipsel(s, this.jetzt - s.seit, s.farben).forEach((t, k) => {
        const x = Math.round((p.x + t.x) / 2) * 2, y = Math.round((p.y + t.y) / 2) * 2;
        ctx.globalAlpha = Math.max(0, t.alpha);
        if (k % 2 && s.bild && s.bild.width) { // Stück aus dem Bild des Gegners
          const m = s.bild.width / 32, q = Math.max(2, Math.round(t.h / 2 * m));
          ctx.drawImage(s.bild, Math.round((9 + 14 * Wucht.streu(k, s.id)) * m), Math.round((9 + 16 * Wucht.streu(s.id, k)) * m), q, q, x, y, t.b + 2, t.h + 2);
        } else { ctx.fillStyle = "rgba(16,16,24,0.55)"; ctx.fillRect(x, y + 2, t.b, t.h); ctx.fillStyle = t.farbe; ctx.fillRect(x, y, t.b, t.h); }
      });
    }
    ctx.restore();
  },

  // === Gefahren mit Muster (#106): Schraffur und Ringe, damit Gefahr nicht nur an der Farbe hängt ===
  mitMuster() { return typeof Einstellungen !== "undefined" && Einstellungen.laden().muster; },
  gefahrMuster(ctx) {
    if (this.musterStoff) return this.musterStoff;
    const k = document.createElement("canvas"), g = k.getContext("2d");
    k.width = k.height = 16;
    for (const [farbe, breite] of [["rgba(10,10,20,0.9)", 6], ["rgba(255,255,255,0.95)", 2.5]]) { g.strokeStyle = farbe; g.lineWidth = breite; g.beginPath(); for (const v of [-16, 0, 16]) { g.moveTo(v - 2, 18); g.lineTo(v + 18, -2); } g.stroke(); }
    return (this.musterStoff = ctx.createPattern(k, "repeat"));
  },
  // Schraffiert den aktuellen Pfad (nach dem Füllen) bzw. einen Kreis um einen Spielpunkt
  schraffiere(ctx) {
    if (!this.mitMuster()) return;
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = this.gefahrMuster(ctx);
    ctx.fill();
    ctx.restore();
  },
  schraffiereKreis(ctx, ort, r) {
    if (!this.mitMuster()) return;
    const p = this.bildschirm(ort.x, ort.y);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * this.KACHEL_B, r * this.KACHEL_H, 0, 0, Math.PI * 2);
    this.schraffiere(ctx);
  },
  // Ring um ein Gegnergeschoss: schwarz-weiß, auf jedem Boden zu sehen
  geschossRing(ctx, g) {
    if (g.von !== "gegner" || !this.mitMuster()) return;
    const p = this.bildschirm(g.x, g.y), r = Math.max(9, g.radius * this.KACHEL_B + 6);
    ctx.save();
    for (const [farbe, breite] of [["#101018", 6], ["#ffffff", 2.5]]) { ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.beginPath(); ctx.arc(p.x, p.y - this.GESCHOSS_HOEHE, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  },

  // Werte-Übersicht (#41): dunkle, halbtransparente Fläche über dem Spielfeld, solange huelle.werte gilt (nur im Spiel und in der Pause).
  // Eine Figur: links Werte, rechts Fähigkeiten und Gegenstände; im Koop beide Figuren nebeneinander. Gerechnet wird in Werte (js/werte.js).
  werteUebersicht(ctx, zustand, huelle) {
    if (!huelle || !huelle.werte || (zustand.phase !== "spiel" && zustand.phase !== "pause")) return;
    const g = this.groesse(zustand.raum);
    // #95, #98: ab drei Plätzen (oder wenn der Mitspieler weg ist) groß nur die eigene Figur, die anderen je eine Zeile am unteren Rand
    const jede = Werte.alle(zustand), nurIch = jede.length > 2 || zustand.spieler.some((s) => s.raus) ? this.meineFigur(huelle) : null;
    const andere = nurIch === null ? [] : jede.map((w, nr) => ({ w, nr })).filter((a) => a.nr !== nurIch && !zustand.spieler[a.nr].raus);
    const alle = nurIch === null ? jede : [jede[nurIch] || jede[0]];
    const koop = alle.length > 1;
    const rand = 24, fuss = andere.length > 0 ? andere.length * 30 + 12 : 0;
    const breite = (g.breite - 3 * rand) / alle.length - (alle.length - 1) * 0;
    ctx.save();
    ctx.fillStyle = "rgba(8,10,16,0.93)";
    ctx.fillRect(0, 0, g.breite, g.hoehe);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const farben = this.FIGUR_FARBEN;
    // Synergien (#44, #67, #70): wirkende mit Zutaten und Wirkung (zwei Zeilen), die übrigen nur mit Namen, SYN_JE_ZEILE je Zeile (sonst wird die Schrift im Koop zu klein)
    const SYN_JE_ZEILE = 5;
    const synZeilen = (w) => {
      const an = w.synergien.filter((e) => e.aktiv), aus = w.synergien.filter((e) => !e.aktiv), z = [];
      for (const e of an) z.push(["● " + e.name + ": " + e.zutaten.join(" + "), "eintrag"], ["      " + e.wirkung, "eintrag"]);
      for (let i = 0; i < aus.length; i += SYN_JE_ZEILE) z.push(["○ " + aus.slice(i, i + SYN_JE_ZEILE).map((e) => e.name).join(" · "), "aus"]);
      return z.length ? [["Synergien", "titel"]].concat(z) : [];
    };
    const zeilenZahl = (w) => 9 + (w.aktiv ? 1 + (w.aktiv.werte ? 1 : 0) : 0) + (w.wurfart ? 1 : 0) + (w.schutz.length > 0 ? 1 : 0) + w.serien.length + (w.rausch > 0 ? 1 : 0) + (w.faehigkeiten.length ? w.faehigkeiten.length + 1 : 0) + (w.gegenstaende.length ? w.gegenstaende.length + 1 : 0) + synZeilen(w).length;
    const koopGross = Math.min(22, (g.hoehe - 2 * rand) / (Math.max(...alle.map(zeilenZahl)) * 1.45 + 0.5)); // im Koop haben beide Figuren dieselbe Schriftgröße
    alle.forEach((w, k) => {
      const x0 = koop ? rand + k * (breite + rand) : rand;
      const b = koop ? breite : g.breite - 2 * rand;
      const zahl = Werte.zahl, plus = (n) => Werte.plus(n);
      const stat = [
        ["Stufe " + w.stufe + plus(w.zuwachs.stufe), "Erfahrung " + zahl(w.erfahrung) + " / " + w.erfahrungNoetig],
        ["Herzen " + w.herzen + " / " + w.herzenMax + plus(w.zuwachs.herzenMax)],
        ["Wurf " + zahl(w.wurfSchaden) + plus(w.zuwachs.wurfSchaden) + " · " + zahl(w.wuerfeProSek) + "/s" + plus(w.zuwachs.wuerfeProSek)],
        ["Schlag " + zahl(w.schlagSchaden) + plus(w.zuwachs.schlagSchaden) + " · " + zahl(w.schlaegeProSek) + "/s" + plus(w.zuwachs.schlaegeProSek)],
        ["Tempo " + zahl(w.tempo) + plus(w.zuwachs.tempo)],
        ["Rolle: Abklingzeit " + zahl(w.rolleAbkling) + " s" + (w.zuwachs.rolleAbkling < 0 ? " (" + zahl(w.zuwachs.rolleAbkling) + ")" : plus(w.zuwachs.rolleAbkling)), "Weite " + zahl(w.rolleWeite) + plus(w.zuwachs.rolleWeite) + (w.rolleSchutz > 0 ? " · danach " + zahl(w.rolleSchutz) + " s geschützt" : "")],
        ["Münzen " + w.muenzen + (w.muenzFaktor > 1 ? " (×" + zahl(w.muenzFaktor) + ")" : "")],
        ["Schaden/s: Wurf " + zahl(w.dpsWurf) + plus(w.zuwachs.dpsWurf) + " · Schlag " + zahl(w.dpsSchlag) + plus(w.zuwachs.dpsSchlag)],
      ].map((z) => z.join("   "));
      const wirtschaft = [w.rabatt > 0 ? "Kiosk −" + w.rabatt + " %" : "", w.glueck > 1 ? "Glück ×" + zahl(w.glueck) : "", w.plan ? "Schulplan" : "", w.sparschwein ? "Sparschwein: +2 Herzen" : ""].filter(Boolean); // #66
      const rettung = [w.schutzpunkte > 0 ? "Schutzpunkte " + w.schutzpunkte : "", w.notfall ? "Notfall-Pausenbrot bereit" : "", w.entschuldigung ? "Entschuldigung bereit" : "", w.fluch ? "Nachsitzen: Gegner zäher, mehr Beute" : ""].filter(Boolean); // #65
      if (rettung.length > 0) stat.push(rettung.join(" · "));
      if (wirtschaft.length > 0) stat.push(wirtschaft.join(" · "));
      if (w.aktiv) stat.push("Aktiv: " + w.aktiv.name + " " + w.aktiv.ladung + " / " + w.aktiv.max + " – " + w.aktiv.wirkung + (w.aktiv.status ? " [" + w.aktiv.status + "]" : ""));
      if (w.aktiv && w.aktiv.werte) stat.push("      " + w.aktiv.werte); // #61: Radius, Dauer, Schaden der Bodenzonen
      if (w.wurfart) stat.push("Wurfart: " + w.wurfart.name + " – " + w.wurfart.wirkung); // #56
      if (w.schutz.length > 0) stat.push("Schutz: " + w.schutz.join(" · ")); // #58
      for (const z of w.serien) stat.push(z); // #64
      if (w.rausch > 0) stat.push("Rausch aktiv: " + w.rausch + " s (+" + w.rauschPlus + " Schaden)");
      const liste = (titel, eintraege) => (eintraege.length === 0 ? [] : [[titel, true]].concat(eintraege.map((e) =>
        [e.name + " " + (e.max === null ? e.stufe + "×" : "Stufe " + e.stufe + " von " + e.max) + " – " + e.wirkung, false])));
      const kopf = (koop ? "Figur " + (k + 1) : "Werte") + (w.figur ? ": " + w.figur.name + " (" + w.figur.rolle + ") – " + w.figur.besonderheit : ""); // #48
      const zeilen = [[kopf, "kopf"]].concat(stat.map((z) => [z, "wert"]))
        .concat(liste("Fähigkeiten", w.faehigkeiten).map((z) => [z[0], z[1] ? "titel" : "eintrag"]))
        .concat(liste("Gegenstände", w.gegenstaende).map((z) => [z[0], z[1] ? "titel" : "eintrag"]))
        .concat(synZeilen(w));
      // Eine Figur: Werte links, Listen rechts; Koop: alles untereinander, die Schrift passt sich der Zeilenzahl an.
      const spalten = koop ? [zeilen] : [zeilen.slice(0, 1 + stat.length), zeilen.slice(1 + stat.length)];
      spalten.forEach((spalte, s) => {
        const sb = koop ? b : (b - rand) / 2;
        const sx = x0 + s * (sb + rand);
        const gross = koop ? koopGross : Math.min(30, (g.hoehe - fuss - 2 * rand) / (spalte.length * 1.45 + 0.5));
        let y = rand + 6;
        for (const [text, art] of spalte) {
          let px = art === "kopf" ? gross * 1.3 : art === "eintrag" || art === "aus" ? gross * 0.8 : gross;
          ctx.font = (art === "eintrag" || art === "aus" ? "" : "bold ") + Math.round(px) + "px sans-serif";
          ctx.fillStyle = art === "kopf" ? farben[nurIch === null ? k : nurIch] : art === "titel" ? "#9aa3b5" : art === "eintrag" ? "#e6e9f0" : art === "aus" ? "#6f7788" : "#ffffff"; // aus: Synergie, die (noch) nicht wirkt
          while (ctx.measureText(text).width > sb && px > 10) { px -= 1; ctx.font = (art === "eintrag" || art === "aus" ? "" : "bold ") + Math.round(px) + "px sans-serif"; }
          y += px * 0.75;
          ctx.fillText(text, sx, y);
          y += px * 0.7 + (art === "titel" ? 2 : 0);
        }
      });
    });
    andere.forEach(({ w, nr }, k) => {
      const y = g.hoehe - fuss + 12 + k * 30;
      ctx.font = Rahmen.schrift(20);
      ctx.fillStyle = farben[nr];
      ctx.fillText("Spieler " + (nr + 1) + (w.figur ? " · " + w.figur.name : ""), rand, y);
      ctx.fillStyle = "#e6e9f0";
      ctx.fillText(this.werteZeile(w), rand + 260, y);
    });
    ctx.restore();
  },
  // Die wichtigsten Werte eines Mitspielers in einer Zeile (#98)
  werteZeile(w) {
    const zahl = Werte.zahl;
    return "Stufe " + w.stufe + " · " + (w.herzen > 0 ? "Herzen " + zahl(w.herzen) + " / " + w.herzenMax : "am Boden") + " · Schaden/s: Wurf " + zahl(w.dpsWurf) + ", Schlag " + zahl(w.dpsSchlag)
      + " · Tempo " + zahl(w.tempo) + " · Münzen " + w.muenzen + (w.aktiv ? " · " + w.aktiv.name : "");
  },

  // Bildschirm-Koordinate der Bodenfläche einer Kachel (oben links).
  bildschirm(x, y) {
    return { x: x * this.KACHEL_B, y: y * this.KACHEL_H + this.WAND_H };
  },

  // Umkehrung von `bildschirm`: Punkt auf der Leinwand (px) → Punkt auf dem Boden (Spielkoordinaten).
  spielKoordinaten(px, py) {
    return { x: px / this.KACHEL_B, y: (py - this.WAND_H) / this.KACHEL_H };
  },

  // Das Thema des Stockwerks (Datensatz aus Kern.THEMEN) oder null.
  themaVon(zustand) {
    const st = zustand.stockwerk;
    return (st && st.thema && Kern.THEMEN[st.thema]) || null;
  },

  // Themenfarbe für ein Bild: Boden und Wand werden getönt, alles andere nicht (null).
  themaFarbe(name) {
    if (!this.thema) return null;
    if (name.startsWith("boden")) return this.thema.farben.boden;
    if (name === "wand") return this.thema.farben.wand;
    return null;
  },

  // Kopie des Bildes mit Farbton (Alpha bleibt erhalten), je Bild und Farbe nur einmal gebaut.
  getoent(name, b, farbe) {
    const schluessel = name + "|" + farbe;
    if (!this.getoentCache) this.getoentCache = {};
    let c = this.getoentCache[schluessel];
    if (!c || c.quelle !== b) {
      const leinwand = document.createElement("canvas");
      leinwand.width = b.width;
      leinwand.height = b.height;
      const k = leinwand.getContext("2d");
      k.drawImage(b, 0, 0);
      k.globalCompositeOperation = "source-atop";
      k.globalAlpha = this.TON_STAERKE;
      k.fillStyle = farbe;
      k.fillRect(0, 0, b.width, b.height);
      c = this.getoentCache[schluessel] = { bild: leinwand, quelle: b };
    }
    return c.bild;
  },
  TON_STAERKE: 0.6, // so stark deckt der Themenfarbton die Kachelbilder

  // Zeichnet (einen Ausschnitt des) Bild(es) ganzzahlig vergrößert. Gibt false zurück, wenn das Bild fehlt.
  // Ausschnitt: Quellzeilen ab `von` bis `bis` (Standard: ganzes Bild); Ziel: oben links bei (x, y), auf ganze Pixel gerundet.
  bild(ctx, name, x, y, von, bis) {
    let b = Bilder.holen(name);
    if (this.bildLog && !name.includes("#") && !this.bildLog.some((e) => e[1] === name && e[3] === 0)) this.bildLog.push([(n) => Bilder.holen(n), name, b, 0]);
    if (!b) return false;
    const ton = this.themaFarbe(name);
    if (ton) b = this.getoent(name, b, ton);
    von = von || 0;
    bis = bis || b.height;
    const s = this.SKALIERUNG, rand = (b.rand || 0) * s; // Filmbilder haben manchmal freie Punkte rundum
    ctx.drawImage(b, 0, von, b.width, bis - von, Math.round(x) - rand, Math.round(y) - rand, b.width * s, (bis - von) * s);
    return true;
  },

  // === Animationen: Filme aus js/filme.js (Bilder.filmName), Rechenhilfen aus js/bewegung.js. Nur Anzeige. ===
  zeitMs() { return ((this.jetzt || 0) * 1000) / 60; },
  // Bildname des Films zur aktuellen Zeit, oder null; grund = Name des Standbilds (selbst gezeichnet: hat Vorrang)
  film(name, versatz, grund) { return Bilder.filmName ? Bilder.filmName(name, this.zeitMs() + (versatz || 0), grund || name) : null; },
  filmOder(name, versatz) { return this.film(name, versatz) || name; },
  // Lichtschein: weich und schwach (LICHT), damit Gefahren immer besser zu sehen sind als die Stimmung. farbe = "r,g,b", staerke 0 bis 1.
  LICHT: 0.3, // je Bild gesetzt: 0, wenn die Lichteffekte in den Einstellungen aus sind (#106)
  lichtschein(ctx, farbe, x, y, r, staerke) {
    const b = Bilder.bauen && Bilder.bauen("licht:" + farbe + "#", (k) => {
      const g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(" + farbe + ",1)"); g.addColorStop(0.45, "rgba(" + farbe + ",0.36)"); g.addColorStop(1, "rgba(" + farbe + ",0)");
      k.fillStyle = g; k.fillRect(0, 0, 64, 64);
    }, 64, 64);
    if (!b) return;
    const q = r * (1 + 0.05 * Math.sin((this.jetzt || 0) / 5 + x));
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha *= this.LICHT * staerke;
    ctx.drawImage(b, x - q, y - q, 2 * q, 2 * q);
    ctx.restore();
  },
  // Lichtstreifen, der ab und zu über einen Gegenstand läuft (schritt 0 bis 7): einmal je Bild und Schritt gebaut
  glanz(ctx, name, schritt, x, y, gr) {
    const b = Bilder.holen(name);
    if (!b || !Bilder.bauen) return;
    const g = Bilder.bauen("glanz:" + name + "#" + schritt, (k) => {
      k.fillStyle = "#fffbea";
      const m = -2 + schritt * (b.width + b.height + 4) / 8;
      for (let j = 0; j < b.height; j++) k.fillRect(Math.round(m - j), j, 3, 1);
      k.globalCompositeOperation = "destination-in";
      k.drawImage(b, 0, 0);
    }, b.width, b.height);
    if (!g) return;
    ctx.save();
    ctx.globalAlpha *= 0.5;
    ctx.drawImage(g, Math.round(x), Math.round(y), gr, gr);
    ctx.restore();
  },

  // Boden-Zwischenspeicher (#73): der reine Boden (ohne Treppe, Podest, Regal) wird je Raum einmal in eine Zwischen-Leinwand gezeichnet und dann kopiert.
  // Neu gebaut bei anderem Raum/Thema/Maß/dpr oder wenn sich ein benutztes Bild ändert (nachgeladen). Ohne `document` (Node) wird direkt gezeichnet.
  // g: Größe des ganzen Raums (px); schirm: Größe des Bildschirms; kopiert wird nur der Ausschnitt der Kamera (#82).
  bodenZeichnen(ctx, raum, g, dpr, schirm) {
    const direkt = () => { for (let j = 0; j < raum.hoehe; j++) for (let i = 0; i < raum.breite; i++) this.boden(ctx, i, j); this.spielfeld(ctx, raum); this.wandSchatten(ctx, raum); this.teppich(ctx); };
    if (typeof document === "undefined" || !document.createElement) return direkt();
    const schluessel = [this.umg ? this.umg.thema + "|" + this.umg.id : "-",
      this.thema ? this.thema.farben.boden : "-", g.breite, g.hoehe, dpr].join("|");
    let c = this.bodenCache;
    const gueltig = c && c.kacheln === raum.kacheln && c.schluessel === schluessel && c.bilder.every((e) => e[0](e[1]) === e[2]);
    if (!gueltig) {
      let leinwand;
      try {
        leinwand = c && c.leinwand ? c.leinwand : document.createElement("canvas");
        leinwand.width = Math.round(g.breite * dpr);
        leinwand.height = Math.round(g.hoehe * dpr);
        const k = leinwand.getContext("2d");
        if (!k) return direkt();
        k.setTransform(dpr, 0, 0, dpr, 0, 0);
        k.imageSmoothingEnabled = false;
        this.bildLog = [];
        const bilder = this.bildLog;
        for (let j = 0; j < raum.hoehe; j++) for (let i = 0; i < raum.breite; i++) this.boden(k, i, j);
        this.spielfeld(k, raum);
        this.wandSchatten(k, raum);
        this.teppich(k);
        this.bildLog = null;
        c = this.bodenCache = { kacheln: raum.kacheln, schluessel, leinwand, bilder, baut: ((c && c.baut) || 0) + 1 };
      } catch (fehler) { this.bildLog = null; return direkt(); }
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const v = this.versatz || { x: 0, y: 0 }, s = schirm || g;
    const sx = Math.round(v.x * dpr), sy = Math.round(v.y * dpr);
    const sb = Math.min(c.leinwand.width - sx, Math.round(s.breite * dpr)), sh = Math.min(c.leinwand.height - sy, Math.round(s.hoehe * dpr));
    if (sb > 0 && sh > 0) ctx.drawImage(c.leinwand, sx, sy, sb, sh, 0, 0, sb, sh);
    ctx.restore();
  },

  // Sporthalle: aufgemalte Linien (Mittellinie, Anstoßkreis, Seitenlinien) über das ganze Hallenfeld, nur auf dem großen Hallenboden
  spielfeld(ctx, raum) {
    if (this.umg && /^boss-/.test(this.umg.bereich || "")) { // Bossraum (#111): ein großes Bild über den ganzen Boden, mittig; die Wände liegen später darüber
      const name = "raumboden-" + this.umg.bereich.slice(5), b = Bilder.holen(name), s = this.SKALIERUNG;
      if (this.bildLog) this.bildLog.push([(n) => Bilder.holen(n), name, b, 0]);
      if (b) ctx.drawImage(b, Math.round((raum.breite * this.KACHEL_B - b.width * s) / 2), Math.round((raum.hoehe * this.KACHEL_H - b.height * s) / 2) + this.WAND_H, b.width * s, b.height * s);
      return;
    }
    if (!this.umg || this.umg.thema !== "sport" || !Bilder.bodenMuster || !Bilder.bodenMuster("sport", "kacheln/boden-sport-0", 0, 0) || raum.breite < 10 || raum.hoehe < 7) return;
    const s = this.SKALIERUNG, a = this.bildschirm(1.5, 1.5), e = this.bildschirm(raum.breite - 1.5, raum.hoehe - 1.5), mx = (a.x + e.x) / 2, my = (a.y + e.y) / 2;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#fff0c1";
    ctx.fillRect(a.x, a.y, e.x - a.x, 2 * s); ctx.fillRect(a.x, e.y - 2 * s, e.x - a.x, 2 * s);
    ctx.fillRect(a.x, a.y + 2 * s, 2 * s, e.y - a.y - 4 * s); ctx.fillRect(e.x - 2 * s, a.y + 2 * s, 2 * s, e.y - a.y - 4 * s);
    ctx.fillRect(Math.round(mx / s) * s - s, a.y + 2 * s, 2 * s, e.y - a.y - 4 * s);
    const rx = 1.7 * this.KACHEL_B, ry = 1.7 * this.KACHEL_H;
    for (let y = -ry; y <= ry; y += s) for (let x = -rx; x <= rx; x += s) { // Kreis aus ganzen Bildpunkten, passend zur Pixelgrafik
      const d = Math.hypot(x / rx, y / ry);
      if (d <= 1 && d > 0.955) ctx.fillRect(Math.round((mx + x) / s) * s, Math.round((my + y) / s) * s, s, s);
    }
    ctx.restore();
  },

  // Boden: Parkett wechselt zwischen drei Varianten, fest nach Kachelposition.
  boden(ctx, i, j) {
    if (this.umgBoden(ctx, i, j)) return;
    const f = this.farben;
    const p = this.bildschirm(i, j);
    const variante = (i * 7 + j * 3) % 3;
    if (this.bild(ctx, "boden" + variante, p.x, p.y, 0, this.KACHEL_H / this.SKALIERUNG)) return;
    ctx.fillStyle = this.thema ? this.thema.farben.boden : (i + j) % 2 === 0 ? f.boden1 : f.boden2;
    ctx.fillRect(p.x, p.y, this.KACHEL_B, this.KACHEL_H);
    if (this.thema && (i + j) % 2 === 0) { ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(p.x, p.y, this.KACHEL_B, this.KACHEL_H); }
    ctx.strokeStyle = f.fuge;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, this.KACHEL_B - 1, this.KACHEL_H - 1);
  },

  // === Umgebung (#71): Boden- und Wandvarianten, Wand- und Randdeko je Raumthema. Reine Optik: gewählt wird aus Raum und Position (Bilder.variante,
  //     wandDekoPlan, randDekoPlan), nie aus Zufall oder Zustand. Fehlt ein Bild, gilt der alte Boden bzw. die alte Wand; fehlende Deko bleibt weg. ===
  umgebungVon(zustand) {
    const st = zustand.stockwerk, raum = zustand.raum;
    const bereich = Bilder.bereichVon ? Bilder.bereichVon(zustand) : null; // besonderer Raum (#89): Flur, Mensa, Sternwarte, Werkstatt, Sanitätsraum
    const thema = bereich || (st && st.thema);
    if (!thema || !Bilder.umgebungFuer || !Bilder.umgebungFuer(thema) || !raum) return null;
    const id = Bilder.raumKennung(zustand), c = this.umgCache, easy = zustand.modus === "easy";
    if (c && c.kacheln === raum.kacheln && c.thema === thema && c.id === id && c.easy === easy) return c;
    const rand = {}, randPlan = Bilder.randDekoPlan(thema, id, raum.kacheln), wandPlan = Bilder.wandDekoPlan(thema, id, raum.kacheln, bereich ? Bilder.pflichtDeko(bereich, zustand) : null);
    const baby = easy && Bilder.babyDekoPlan ? Bilder.babyDekoPlan(id, raum.kacheln, randPlan, wandPlan) : { rand: [], wand: [] }; // #83: Babysachen nur im Easy Mode
    randPlan.concat(baby.rand).forEach((d) => { (rand[d.j] = rand[d.j] || []).push(d); });
    const typ = bereich ? st.raeume[st.aktuell].typ : null;
    return (this.umgCache = { kacheln: raum.kacheln, thema, id, easy, bereich, wand: wandPlan.concat(baby.wand), rand,
      gang: bereich === "flur" ? Bilder.gangPlan(raum.kacheln) : {}, teppiche: Bilder.teppichPlan(typ, raum.kacheln) });
  },
  // Teppich (#89) auf dem Boden: 96×48 Bildpixel = 3 × 2 Kacheln, liegt in der Zwischen-Leinwand des Bodens.
  teppich(ctx) {
    for (const t of (this.umg && this.umg.teppiche) || []) {
      const p = this.bildschirm(t.x, t.y);
      this.umgBild(t.pfad, ctx, p.x, p.y);
    }
  },
  // Tisch 'o' (blockiert): im besonderen Raum ein passendes Möbel, im Fachraum manchmal ein Tisch mit Heft (#89); fehlt das Bild, der einfache Tisch.
  hindernis(ctx, i, j) {
    const pfad = this.umg && Bilder.hindernisBild(this.umg.bereich, this.umg.id, i, j), p = this.bildschirm(i, j);
    if (pfad && this.umgBild(pfad, ctx, p.x, p.y + this.KACHEL_H - 32 * this.SKALIERUNG)) return;
    this.block(ctx, i, j, "tisch", false);
  },
  // Geschlossene Tür im Flur: Klassentür mit Nummer (#89). Offen sieht jede Tür gleich aus (Pfeil), damit man den Weg erkennt. false: kein Flur oder Bild fehlt.
  flurTuer(ctx, i, j, niedrig) {
    if (!this.umg || this.umg.bereich !== "flur") return false;
    const p = this.bildschirm(i, j), pfad = Bilder.tuerBild(this.umg.id + i + 3 * j);
    return niedrig ? this.umgBild(pfad, ctx, p.x, p.y, 16, 32) : this.umgBild(pfad, ctx, p.x, p.y + this.KACHEL_H - 32 * this.SKALIERUNG);
  },
  // Bild einer Umgebungs-Datei ohne Themenfarbton (die Bilder gehören schon zum Thema); ohne Bild false. Ausschnitt wie bei `bild`.
  umgBild(pfad, ctx, x, y, von, bis, breite, ersatz, ton) {
    let b = Bilder.holenUmgebung(pfad, ersatz);
    if (this.bildLog && !this.bildLog.some((e) => e[1] === pfad && e[3] === 1)) this.bildLog.push([(n) => Bilder.holenUmgebung(n, ersatz), pfad, b, 1]);
    if (!b) return false;
    const film = !this.bildLog && Bilder.UMGEBUNG_FILM && Bilder.UMGEBUNG_FILM[pfad], name = film && this.film(film, Math.round(x) * 53, "umg:" + pfad); // bewegte Deko, jede in ihrem eigenen Takt
    if (name) b = Bilder.holen(name);
    if (ton && Bilder.istErsatz(pfad, ersatz)) b = this.getoent("umg:" + pfad, b, ton); // KI-Ersatzkachel (#72): in der Themenfarbe wie das Parkett
    von = von || 0;
    bis = bis || b.height;
    const s = this.SKALIERUNG;
    ctx.drawImage(b, 0, von, b.width, bis - von, Math.round(x), Math.round(y), (breite || b.width) * s, (bis - von) * s);
    return true;
  },
  umgBoden(ctx, i, j) {
    if (!this.umg) return false;
    const v = Bilder.variante(this.umg.thema, "boden", this.umg.id, i, j), p = this.bildschirm(i, j), gang = this.umg.gang[i + "," + j];
    if (gang && this.umgBild(Bilder.gangBild(gang), ctx, p.x, p.y, 0, this.KACHEL_H / this.SKALIERUNG)) return true; // Leitlinie im Flur (#89)
    if (Bilder.bodenMuster) { // großes, nahtloses Bodenmuster (4 × 4 Kacheln); ein selbst gezeichneter Boden hat Vorrang
      Bilder.holenUmgebung(v.pfad, v.ersatz);
      const muster = Bilder.bodenMuster(this.umg.thema, v.pfad, i, j), grund = (Bilder.umgebungFuer(this.umg.thema) || {}).grund || this.umg.thema, film = "film:boden-" + grund;
      if (this.bildLog && Bilder.FILMDATEN["boden-" + grund] && !this.bildLog.some((e) => e[1] === film)) this.bildLog.push([(n) => Bilder.holen(n), film, Bilder.holen(film), 0]); // kommt der Bodenstreifen später an, wird neu gezeichnet
      if (muster && this.bild(ctx, muster, p.x, p.y)) return true;
    }
    return this.umgBild(v.pfad, ctx, p.x, p.y, 0, this.KACHEL_H / this.SKALIERUNG, 0, v.ersatz, this.thema && this.thema.farben.boden);
  },
  umgWand(ctx, i, j) {
    if (!this.umg) return false;
    const v = Bilder.variante(this.umg.thema, "wand", this.umg.id, i, j), p = this.bildschirm(i, j);
    return this.umgBild(v.pfad, ctx, p.x, p.y + this.KACHEL_H - 32 * this.SKALIERUNG, 0, 0, 0, v.ersatz, this.thema && this.thema.farben.wand);
  },
  // Wandteile (Tafel, Uhr, Fenster …): ein 32×32- oder 64×32-Bild deckt die Wandkachel(n) der oberen Reihe, wie das Wandbild selbst.
  wandDeko(ctx) {
    for (const d of this.umg.wand) {
      const p = this.bildschirm(d.i, 0);
      if (!this.umgBild(d.eintrag.pfad, ctx, p.x, p.y + this.KACHEL_H - 32 * this.SKALIERUNG) && d.eintrag.form) this.babyForm(ctx, d.eintrag.form, p.x, p.y + this.KACHEL_H - 32 * this.SKALIERUNG); // #83: Code-Form, bis das Bild da ist
    }
  },
  // Randteile (Blumentopf, Regal …) der Zeile j: stehen mit der Unterkante auf ihrer Bodenkachel, Figuren und Gegner kommen danach darüber.
  randDeko(ctx, j) {
    for (const d of this.umg.rand[j] || []) {
      const p = this.bildschirm(d.i, d.j);
      if (!this.umgBild(d.eintrag.pfad, ctx, p.x, p.y + this.KACHEL_H - 32 * this.SKALIERUNG) && d.eintrag.form) this.babyForm(ctx, d.eintrag.form, p.x, p.y + this.KACHEL_H - 32 * this.SKALIERUNG); // #83: Code-Form, bis das Bild da ist
    }
  },

  // === Wände (#100): Eine Wandkachel zeigt ihre Vorderseite nur, wenn man wirklich darauf schaut (darunter ist Boden). Alle anderen sieht man von oben:
  //     dunkle Mauerfläche, zum Raum hin eine helle Kante, die an Ecken, Türen und Innenwänden von selbst passend umläuft. ===
  // Tür in der linken oder rechten Randwand (die Mauer darüber endet dort, statt eine Vorderseite zu zeigen).
  istSeitentuer: (raum, i, j) => (i === 0 || i === raum.breite - 1) && j > 0 && j < raum.hoehe - 1 && (raum.kacheln[j][i] === "T" || raum.kacheln[j][i] === "X"),
  wandVorne(raum, i, j) {
    return raum.kacheln[j][i] === "#" && j < raum.hoehe - 1 && raum.kacheln[j + 1][i] !== "#" && !this.istSeitentuer(raum, i, j + 1);
  },
  // Wo ist Maueroberseite? Raster aus Zellen von 8×8 Bildpixeln, je Kachel 4 breit und 3 hoch. Die Oberseite liegt um WAND_H (eine Zelle) höher als die Grundfläche;
  // bei Vorderseiten ist nur die oberste Zelle Oberseite, die unterste Randwand beginnt erst eine Zelle tiefer (sonst verdeckt sie die Figur davor).
  mauerZellen(raum) {
    const breite = raum.breite * 4, hoehe = raum.hoehe * 3, voll = new Uint8Array(breite * hoehe);
    for (let j = 0; j < raum.hoehe; j++) for (let i = 0; i < raum.breite; i++) {
      if (raum.kacheln[j][i] !== "#") continue;
      const letzte = j === raum.hoehe - 1;
      const von = 3 * j + (letzte ? 1 : 0), bis = this.wandVorne(raum, i, j) ? von + 1 : 3 * j + (j === raum.hoehe - 2 ? 4 : 3);
      for (let y = von; y < bis; y++) for (let x = 4 * i; x < 4 * i + 4; x++) voll[y * breite + x] = 1;
    }
    return { breite, hoehe, voll, ist: (x, y) => x < 0 || y < 0 || x >= breite || y >= hoehe || voll[y * breite + x] === 1 }; // außerhalb geht die Mauer weiter
  },
  // Farbe eines Bildpixels der Oberseite (Name aus MAUER). Abstand zum nächsten offenen Pixel: 1 und 8 Kontur, dazwischen Kante mit Licht von oben links, ab 9 Fläche.
  mauerFarbe(zellen, x, y) {
    const abstand = (X, Y) => {
      const cx = Math.floor(X / 8), cy = Math.floor(Y / 8), dx = X - cx * 8, dy = Y - cy * 8;
      if (!zellen.ist(cx, cy)) return 0;
      let d = 9;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if ((a || b) && !zellen.ist(cx + a, cy + b)) d = Math.min(d, Math.max(a < 0 ? dx + 1 : a > 0 ? 8 - dx : 0, b < 0 ? dy + 1 : b > 0 ? 8 - dy : 0));
      }
      return d;
    };
    const kontur = (X, Y) => { const d = abstand(X, Y); return d === 1 || d === 8; };
    const d = abstand(x, y);
    if (d === 0) return null;
    if (d > 8) return "flaeche";
    if (d === 1 || d === 8) return "kontur";
    if (kontur(x, y + 1) || kontur(x + 1, y)) return "tief";
    if (kontur(x, y - 1) || kontur(x - 1, y)) return "licht";
    return kontur(x, y + 2) || kontur(x + 2, y) ? "schatten" : "mitte";
  },
  // Schulhof (#111): Wo neben einem Raum mindestens 2 × 2 Kacheln Mauer am Stück liegen (L- und T-Räume, Ecken), ist es dort draußen: dunkler Rasen mit Wegplatten.
  // Färbt die Fläche in den Bilddaten um und gibt die Dinge darauf zurück: [{ nr (Bild in hof.png), x, y }] in Bildpunkten. Nur Anzeige, fest je Grundriss.
  schulhof(raum, zellen, daten) {
    const mauer = (i, j) => j >= 0 && j < raum.hoehe && i >= 0 && i < raum.breite && raum.kacheln[j][i] === "#";
    const block = (i, j) => mauer(i, j) && mauer(i + 1, j) && mauer(i, j + 1) && mauer(i + 1, j + 1);
    const hof = new Set(), belegt = new Set(), dinge = [];
    for (let j = 0; j < raum.hoehe; j++) for (let i = 0; i < raum.breite; i++) if (block(i, j)) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) hof.add(i + a + "," + (j + b));
    if (!hof.size) return dinge;
    const flaeche = [1, 3, 5].map((k) => parseInt(this.MAUER.flaeche.slice(k, k + 2), 16)), d = daten.data, B = daten.width;
    const wuerfel = (x, y) => { const h = Math.imul(x * 374761 + y * 668265 + 77, 1274126177); return ((h ^ (h >>> 15)) >>> 0) % 100; };
    for (const n of hof) {
      const [i, j] = n.split(",").map(Number);
      const draussen = (a, b) => { const x = i + a, y = j + b; return x < 0 || y < 0 || x >= raum.breite || y >= raum.hoehe || hof.has(x + "," + y) || !mauer(x, y); }; // zum Raum hin steht schon die Mauer
      const l = !draussen(-1, 0), r = !draussen(1, 0), o = !draussen(0, -1), u = !draussen(0, 1);
      for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) {
        const X = i * 32 + x, Y = j * 24 + y, p = (Y * B + X) * 4;
        if (d[p] !== flaeche[0] || d[p + 1] !== flaeche[1] || d[p + 2] !== flaeche[2]) continue;
        const rand = Math.min(l ? x : 99, r ? 31 - x : 99, o ? y : 99, u ? 23 - y : 99), w = wuerfel(X, Y);
        const c = rand < 2 ? [36, 28, 50] : rand < 4 ? [70, 88, 112] : w < 5 ? [44, 92, 84] : w < 11 ? [24, 58, 62] : [31, 70, 70];
        d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2];
      }
    }
    for (let j = 0; j < raum.hoehe - 1; j++) for (let i = 0; i < raum.breite - 1; i++) { // auf jedem freien 2 × 2-Feld ein Ding
      const felder = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map((f) => f.join());
      if (!block(i, j) || felder.some((f) => belegt.has(f)) || this.wandVorne(raum, i, j + 1) || this.wandVorne(raum, i + 1, j + 1)) continue;
      const w = wuerfel(i * 7 + 3, j * 5 + raum.breite);
      if (w < 38) continue; // Lücken und ein kleiner Versatz, sonst sieht es aufgereiht aus
      felder.forEach((f) => belegt.add(f));
      let nr = [0, 1, 0, 2, 1, 5, 0, 3, 1, 4][w % 10];
      if (nr > 1 && dinge.some((d) => d.nr === nr)) nr = w % 2; // Bank, Tischtennis, Fahrradständer und Laterne je Raum nur einmal
      dinge.push({ nr, x: i * 32 + 8 + (w % 7) - 3, y: j * 24 + 9 + (w % 5) - 2 });
    }
    return dinge;
  },
  mauerStuecke: {}, // fertige Zellen (8×8 Bildpunkte RGBA) je Nachbarschaft
  // Oberseite aller Wände des Raums als Bild (1 Bildpixel = SKALIERUNG px), je Grundriss einmal gerechnet. Ohne `document` (Node) null.
  mauerBild(raum) {
    let c = this.mauerCache;
    const hofBild = Bilder.holen("hof");
    if (c && c.kacheln === raum.kacheln && c.hof === hofBild) return c.leinwand;
    if (typeof document === "undefined" || !document.createElement) return null;
    const plan = Array.from(raum.kacheln, (z) => Array.from(z, (k) => (k === "#" || k === "T" || k === "X" ? k : ".")).join("")).join("/");
    if (c && c.plan === plan && c.hof === hofBild) { c.kacheln = raum.kacheln; return c.leinwand; } // nur ein Tisch o. Ä. hat sich geändert
    let leinwand = null;
    try {
      const zellen = this.mauerZellen(raum), farbe = {};
      for (const n in this.MAUER) farbe[n] = [1, 3, 5].map((k) => parseInt(this.MAUER[n].slice(k, k + 2), 16));
      leinwand = document.createElement("canvas");
      leinwand.width = zellen.breite * 8;
      leinwand.height = zellen.hoehe * 8;
      const k = leinwand.getContext("2d"), daten = k.createImageData(leinwand.width, leinwand.height);
      for (let cy = 0; cy < zellen.hoehe; cy++) for (let cx = 0; cx < zellen.breite; cx++) {
        if (!zellen.ist(cx, cy)) continue;
        // Das Aussehen einer Zelle hängt nur von ihren Nachbarn (zwei Zellen weit) ab: gleiche Stücke nur einmal rechnen
        let art = 0;
        for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) art = art * 2 + (zellen.ist(cx + a, cy + b) ? 1 : 0);
        let stueck = this.mauerStuecke[art];
        if (!stueck) {
          stueck = this.mauerStuecke[art] = new Uint8ClampedArray(256);
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) stueck.set([...farbe[this.mauerFarbe(zellen, cx * 8 + x, cy * 8 + y)], 255], (y * 8 + x) * 4);
        }
        for (let y = 0; y < 8; y++) daten.data.set(stueck.subarray(y * 32, y * 32 + 32), ((cy * 8 + y) * leinwand.width + cx * 8) * 4);
      }
      const dinge = this.schulhof(raum, zellen, daten);
      k.putImageData(daten, 0, 0);
      if (hofBild) for (const d of dinge) k.drawImage(hofBild, d.nr * 48, 0, 48, 32, d.x, d.y, 48, 32);
    } catch (fehler) { leinwand = null; }
    this.mauerCache = { kacheln: raum.kacheln, plan, leinwand, hof: hofBild };
    return leinwand;
  },
  wand(ctx, raum, i, j) {
    const s = this.SKALIERUNG, mauer = this.mauerBild(raum), x = i * this.KACHEL_B, y = j * this.KACHEL_H; // y: Oberkante der Oberseite
    const oberseite = (zx, zy, zb, zh) => { // Zellen relativ zur Kachel
      const q = [i * 32 + zx * 8, j * 24 + zy * 8, zb * 8, zh * 8];
      if (mauer) return ctx.drawImage(mauer, ...q, x + zx * 8 * s, y + zy * 8 * s, q[2] * s, q[3] * s);
      ctx.fillStyle = this.MAUER.flaeche;
      ctx.fillRect(x + zx * 8 * s, y + zy * 8 * s, q[2] * s, q[3] * s);
    };
    if (j === raum.hoehe - 1) return oberseite(0, 1, 4, 2);
    if (!this.wandVorne(raum, i, j)) return oberseite(0, 0, 4, j === raum.hoehe - 2 ? 4 : 3);
    if (!this.umgWand(ctx, i, j)) this.block(ctx, i, j, "wand", false);
    if (mauer) { oberseite(0, 0, 1, 1); oberseite(3, 0, 1, 1); } // nur die Enden: dort treffen Ecken auf die Kante, in der Mitte darf eine Lampe darüber ragen
    ctx.fillStyle = this.MAUER.kontur; // freies Ende einer Innenwand
    const frei = (k) => k >= 0 && k < raum.breite && raum.kacheln[j][k] !== "#" && raum.kacheln[j][k] !== "T" && raum.kacheln[j][k] !== "X";
    if (frei(i - 1)) ctx.fillRect(x, y + 8 * s, s, 24 * s);
    if (frei(i + 1)) ctx.fillRect(x + this.KACHEL_B - s, y + 8 * s, s, 24 * s);
  },
  // Schatten der Wände auf dem Boden (Licht von oben links), einmal in den Boden-Zwischenspeicher gezeichnet.
  wandSchatten(ctx, raum) {
    ctx.fillStyle = "rgba(20,14,34,0.22)";
    for (let j = 1; j < raum.hoehe - 1; j++) for (let i = 1; i < raum.breite - 1; i++) {
      if (raum.kacheln[j][i] === "#") continue;
      const p = this.bildschirm(i, j), oben = raum.kacheln[j - 1][i] === "#";
      if (oben) ctx.fillRect(p.x, p.y, this.KACHEL_B, 6);
      if (raum.kacheln[j][i - 1] === "#") ctx.fillRect(p.x, p.y + (oben ? 6 : 0), 6, this.KACHEL_H - (oben ? 6 : 0));
    }
  },
  // Tür links, rechts oder unten: von oben gesehene Öffnung mit Pfeil nach draußen, geschlossen mit Türblatt. false: obere Tür oder Bild fehlt.
  seitenTuer(ctx, raum, i, j) {
    const unten = j === raum.hoehe - 1;
    if (!unten && !this.istSeitentuer(raum, i, j)) return false;
    const b = Bilder.holen("tuer-" + (unten ? "unten" : "seite") + (raum.tuerenZu ? "-zu" : "-auf")), s = this.SKALIERUNG;
    if (!b) return false;
    const x = i * this.KACHEL_B, y = j * this.KACHEL_H + (unten ? this.WAND_H : 0);
    if (unten || i === 0) { ctx.drawImage(b, x, y, b.width * s, b.height * s); return true; }
    ctx.save(); // rechte Wand: gespiegelt
    ctx.translate(x + this.KACHEL_B, y);
    ctx.scale(-1, 1);
    ctx.drawImage(b, 0, 0, b.width * s, b.height * s);
    ctx.restore();
    return true;
  },

  // Babysachen (#83, Easy Mode) als Code-Formen, solange ihr Bild fehlt: in einem Kasten von 32×32 Bildpixeln (mal SKALIERUNG) ab (x, y), wie das Bild.
  // Rand: unten steht das Ding auf dem Boden; Wand: es hängt an der Wand (Wandfläche oben im Kasten). Pastellfarben, dunkler Rand, damit es am Beamer gut zu sehen ist.
  // massstab (wahlfrei): Größe eines Bildpixels in px (Standard SKALIERUNG), z. B. kleiner für das Abzeichen im HUD.
  babyForm(ctx, form, x, y, massstab) {
    const R = "#3b3046"; // Rand
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(massstab || this.SKALIERUNG, massstab || this.SKALIERUNG);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = R;
    ctx.lineJoin = "round";
    const kreis = (cx, cy, r, farbe) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = farbe; ctx.fill(); ctx.stroke(); };
    const eck = (ex, ey, b, h, r, farbe) => { ctx.beginPath(); ctx.roundRect(ex, ey, b, h, r); ctx.fillStyle = farbe; ctx.fill(); ctx.stroke(); };
    const schatten = (cx, b) => { ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.ellipse(cx, 30, b, 2, 0, 0, Math.PI * 2); ctx.fill(); };
    if (form === "schnuller") { // Ring unten, Schild in der Mitte, Nippel oben
      schatten(16, 11);
      ctx.lineWidth = 2.4; ctx.strokeStyle = "#f28ab2"; ctx.beginPath(); ctx.arc(16, 24, 4.5, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.strokeStyle = R;
      ctx.beginPath(); ctx.ellipse(16, 18, 10, 4.5, 0, 0, Math.PI * 2); ctx.fillStyle = "#8fd3f4"; ctx.fill(); ctx.stroke();
      kreis(16, 18, 1.6, "#ffffff");
      ctx.beginPath(); ctx.moveTo(13, 15); ctx.quadraticCurveTo(12, 7, 16, 7); ctx.quadraticCurveTo(20, 7, 19, 15); ctx.closePath(); ctx.fillStyle = "#f6dca6"; ctx.fill(); ctx.stroke();
    } else if (form === "babyflasche") { // Flasche mit Milch, Ring und Sauger
      schatten(16, 8);
      eck(10, 13, 12, 16, 3, "#ffffff");
      ctx.fillStyle = "#fff6e0"; ctx.fillRect(11, 19, 10, 9);
      ctx.strokeStyle = "#8fa3c0"; ctx.beginPath(); for (const ly of [17, 20, 23, 26]) { ctx.moveTo(18, ly); ctx.lineTo(21, ly); } ctx.stroke();
      ctx.strokeStyle = R;
      eck(9, 10, 14, 4, 1.5, "#8fd3f4");
      ctx.beginPath(); ctx.moveTo(13, 10); ctx.quadraticCurveTo(13, 3, 16, 3); ctx.quadraticCurveTo(19, 3, 19, 10); ctx.closePath(); ctx.fillStyle = "#f6dca6"; ctx.fill(); ctx.stroke();
    } else if (form === "rassel") { // Griff schräg, runder Kopf mit Punkten
      schatten(16, 10);
      ctx.lineWidth = 3.5; ctx.strokeStyle = R; ctx.beginPath(); ctx.moveTo(9, 28); ctx.lineTo(17, 17); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = "#ffd36b"; ctx.beginPath(); ctx.moveTo(9, 28); ctx.lineTo(17, 17); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.strokeStyle = R;
      kreis(9, 28, 2.4, "#f28ab2");
      kreis(20, 12, 7.5, "#f28ab2");
      for (const [px, py] of [[17, 10], [22, 9], [21, 15], [17, 14]]) { ctx.beginPath(); ctx.arc(px, py, 1.2, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill(); }
    } else if (form === "bauklotz") { // drei Klötze mit A, B, C
      schatten(16, 13);
      ctx.font = "bold 6px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const [bx, by, farbe, b] of [[4, 20, "#f28ab2", "A"], [17, 20, "#8fd3f4", "B"], [10.5, 9, "#ffd36b", "C"]]) {
        eck(bx, by, 11, 10, 1, farbe);
        ctx.fillStyle = R; ctx.fillText(b, bx + 5.5, by + 5.5);
      }
    } else if (form === "teddy") { // brauner Bär: Ohren, Kopf, Bauch, Schnauze
      schatten(16, 11);
      kreis(16, 23, 7.5, "#b9824f");
      kreis(16, 24, 4, "#e6c29a");
      kreis(9.5, 7, 3, "#b9824f"); kreis(22.5, 7, 3, "#b9824f");
      kreis(16, 12, 7, "#b9824f");
      kreis(16, 14.5, 3, "#e6c29a");
      ctx.fillStyle = R;
      for (const ax of [13, 19]) { ctx.beginPath(); ctx.arc(ax, 10.5, 1, 0, Math.PI * 2); ctx.fill(); }
      ctx.beginPath(); ctx.arc(16, 13.6, 1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#f28ab2"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(12, 18.5); ctx.lineTo(20, 18.5); ctx.stroke(); // Halsschleife
    } else if (form === "kinderwagen") { // Wanne, Verdeck, Griff, zwei Räder
      schatten(16, 13);
      ctx.beginPath(); ctx.moveTo(4, 14); ctx.lineTo(27, 14); ctx.quadraticCurveTo(27, 24, 16, 24); ctx.quadraticCurveTo(4, 24, 4, 14); ctx.closePath(); ctx.fillStyle = "#8fd3f4"; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, 14); ctx.quadraticCurveTo(6, 4, 16, 4); ctx.lineTo(16, 14); ctx.closePath(); ctx.fillStyle = "#f28ab2"; ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(27, 14); ctx.lineTo(30, 7); ctx.stroke();
      ctx.lineWidth = 1.2;
      kreis(9, 27, 3, "#ffffff"); kreis(23, 27, 3, "#ffffff");
    } else if (form === "windelpaket") { // Paket mit Band und Herz
      schatten(16, 12);
      eck(5, 8, 22, 21, 2, "#cfe8ff");
      ctx.fillStyle = "#ffffff"; ctx.fillRect(5.6, 13, 20.8, 6);
      ctx.fillStyle = "#f28ab2"; ctx.beginPath(); ctx.moveTo(16, 26); ctx.bezierCurveTo(10, 22, 12, 19, 16, 22); ctx.bezierCurveTo(20, 19, 22, 22, 16, 26); ctx.fill();
      ctx.font = "bold 4.5px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = R; ctx.fillText("WINDELN", 16, 16.2);
    } else if (form === "quietscheente") { // gelbe Ente mit Schnabel
      schatten(15, 11);
      ctx.beginPath(); ctx.ellipse(14, 23, 10, 6, 0, 0, Math.PI * 2); ctx.fillStyle = "#ffd84a"; ctx.fill(); ctx.stroke();
      kreis(20, 13, 5.5, "#ffd84a");
      ctx.beginPath(); ctx.moveTo(25, 12.5); ctx.lineTo(30, 14); ctx.lineTo(25, 16); ctx.closePath(); ctx.fillStyle = "#f39a3c"; ctx.fill(); ctx.stroke();
      ctx.fillStyle = R; ctx.beginPath(); ctx.arc(21, 11.5, 1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e0b020"; ctx.beginPath(); ctx.moveTo(8, 21); ctx.quadraticCurveTo(13, 25, 18, 21); ctx.stroke(); // Flügel
    } else if (form === "mobile") { // Wand: Stab an einer Schnur, darunter Stern, Mond und Wolke
      ctx.beginPath(); ctx.moveTo(16, 1); ctx.lineTo(16, 5); ctx.moveTo(4, 5); ctx.lineTo(28, 5); ctx.stroke();
      ctx.strokeStyle = "rgba(59,48,70,0.7)"; ctx.beginPath(); for (const [sx, sl] of [[6, 13], [16, 18], [26, 12]]) { ctx.moveTo(sx, 5); ctx.lineTo(sx, sl); } ctx.stroke();
      ctx.strokeStyle = R;
      const stern = (cx, cy, r, farbe) => { ctx.beginPath(); for (let k = 0; k < 10; k++) { const w = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(cx + Math.cos(w) * rr, cy + Math.sin(w) * rr); } ctx.closePath(); ctx.fillStyle = farbe; ctx.fill(); ctx.stroke(); };
      stern(6, 16, 4, "#ffd84a");
      ctx.beginPath(); ctx.arc(16, 22, 4.5, Math.PI * 0.3, Math.PI * 1.7); ctx.arc(18.5, 21, 3.6, Math.PI * 1.55, Math.PI * 0.45, true); ctx.closePath(); ctx.fillStyle = "#f6dca6"; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(24, 15, 2.5, Math.PI, 0); ctx.arc(28, 15, 2.2, Math.PI * 1.2, Math.PI * 0.5); ctx.lineTo(23, 17.5); ctx.arc(23, 15.5, 2, Math.PI * 0.5, Math.PI * 1.3); ctx.closePath(); ctx.fillStyle = "#8fd3f4"; ctx.fill(); ctx.stroke();
    } else if (form === "laetzchen") { // Wand: Lätzchen an einem Haken
      kreis(16, 3, 1.5, "#9aa1b0");
      ctx.beginPath(); ctx.moveTo(12, 6); ctx.quadraticCurveTo(16, 10, 20, 6);
      ctx.lineTo(25, 9); ctx.quadraticCurveTo(26, 24, 16, 25); ctx.quadraticCurveTo(6, 24, 7, 9); ctx.closePath(); ctx.fillStyle = "#f9b8d0"; ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.setLineDash([1.5, 1.5]); ctx.beginPath(); ctx.moveTo(9, 11); ctx.quadraticCurveTo(10, 22, 16, 22.5); ctx.quadraticCurveTo(22, 22, 23, 11); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#ffd84a"; ctx.beginPath(); ctx.moveTo(16, 19); ctx.bezierCurveTo(11, 15, 13, 12, 16, 14.5); ctx.bezierCurveTo(19, 12, 21, 15, 16, 19); ctx.fill();
    } else if (form === "spieluhr") { // Wand: Spieluhr-Kästchen auf einem Brett, Kurbel und Noten
      ctx.fillStyle = "#8a5a35"; ctx.fillRect(4, 22, 24, 2.5); ctx.strokeRect(4, 22, 24, 2.5);
      eck(8, 11, 16, 11, 2, "#8fd3f4");
      ctx.fillStyle = "#ffffff"; ctx.fillRect(10, 14, 12, 3);
      ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(27, 16); ctx.lineTo(27, 13); ctx.stroke();
      kreis(27, 12.5, 1.2, "#f28ab2");
      ctx.fillStyle = R; ctx.font = "bold 7px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("\u266A", 10, 6); ctx.fillText("\u266B", 19, 4);
    }
    ctx.restore();
  },

  // Quader auf einer Kachel: Oberseite (um WAND_H nach oben versetzt) + Vorderseite.
  // `niedrig` (unterste Randwand): nur ein schmaler Sockel ohne Versatz, sonst verdeckt er die Figur davor.
  block(ctx, i, j, art, niedrig) {
    const f = art === "wand" && this.thema ? { oben: this.thema.farben.wand, vorn: this.thema.farben.wand, kante: "rgba(0,0,0,0.35)" } : this.farben[art];
    const p = this.bildschirm(i, j);
    // Bild (64×64): unten bündig mit der Grundfläche; die niedrige Randwand zeigt nur die unteren 16 Bildzeilen.
    if (niedrig) {
      if (this.bild(ctx, art, p.x, p.y, 16, 32)) return;
    } else if (this.bild(ctx, art, p.x, p.y + this.KACHEL_H - 32 * this.SKALIERUNG)) return;
    const hoeheOben = niedrig ? this.SOCKEL_OBEN : this.KACHEL_H;
    const hoeheVorn = niedrig ? this.SOCKEL_VORN : this.WAND_H;
    const yOben = niedrig ? p.y : p.y - this.WAND_H;
    ctx.fillStyle = f.oben;
    ctx.fillRect(p.x, yOben, this.KACHEL_B, hoeheOben);
    ctx.fillStyle = f.vorn;
    ctx.fillRect(p.x, yOben + hoeheOben, this.KACHEL_B, hoeheVorn);
    ctx.strokeStyle = f.kante;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, yOben + 0.5, this.KACHEL_B - 1, hoeheOben + hoeheVorn - 1);
    ctx.beginPath(); // Kante zwischen Oberseite und Vorderseite
    ctx.moveTo(p.x, yOben + hoeheOben + 0.5);
    ctx.lineTo(p.x + this.KACHEL_B, yOben + hoeheOben + 0.5);
    ctx.stroke();
  },

  // Gekipptes Pult (#62): ein niedriger Quader (Deckung), Tischplatte steil nach vorn gekippt, ohne eigenes Bild.
  gekipptesPult(ctx, i, j) {
    const f = this.farben.tisch, p = this.bildschirm(i, j), h = Math.round(this.WAND_H * 0.5);
    ctx.fillStyle = f.vorn;
    ctx.fillRect(p.x + 2, p.y + this.KACHEL_H - h - 2, this.KACHEL_B - 4, h);
    ctx.fillStyle = f.oben;
    ctx.fillRect(p.x + 2, p.y + this.KACHEL_H - h - 2 - Math.round(this.KACHEL_H * 0.45), this.KACHEL_B - 4, Math.round(this.KACHEL_H * 0.45));
    ctx.strokeStyle = f.kante;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 2.5, p.y + this.KACHEL_H - h - 1.5 - Math.round(this.KACHEL_H * 0.45), this.KACHEL_B - 5, h + Math.round(this.KACHEL_H * 0.45) - 1);
    ctx.fillStyle = f.kante; // drei Tischbeine ragen schräg heraus
    for (const dx of [0.2, 0.5, 0.8]) ctx.fillRect(p.x + Math.round(this.KACHEL_B * dx), p.y + this.KACHEL_H - h - 2 - Math.round(this.KACHEL_H * 0.45) - 5, 2, 6);
  },


  // Das Lineal schwingt (#38): Bild "lineal" (zeigt nach rechts oben) dreht in einem Bogen von -70° bis +70° um die Schlagrichtung, über die Schlagdauer;
  // dahinter ein heller Bogen. Größer als im Inventar (5-fach), damit es am Beamer auffällt.
  linealSchwung(ctx, s) {
    const k = s.schlag;
    const f = this.bildschirm(s.x, s.y);
    const mx = k.rx * this.KACHEL_B, my = k.ry * this.KACHEL_H; // Richtung auf dem Bildschirm
    const basis = Math.atan2(my, mx);
    const fortschritt = Math.min(1, Math.max(0, (Kern.SCHLAG_DAUER - k.ticksRest) / (Kern.SCHLAG_DAUER - 1)));
    const halb = (70 * Math.PI) / 180;
    const winkel = basis - halb + 2 * halb * fortschritt;
    const px = Math.round(f.x), py = Math.round(f.y - 20); // Hand der Figur
    const film = Bilder.filmBild && Bilder.filmBild("linealschwung", Bilder.filmAnteil("linealschwung", fortschritt), "linealschwung-0");
    if (film) { // acht Bilder: Durchzug mit Schweif, dann klingt er aus; der Griff liegt im Bild bei (10, 34)
      const b = Bilder.holen(film), s4 = 4;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(px, py);
      ctx.rotate(basis);
      ctx.drawImage(b, -6 * s4, -34 * s4, b.width * s4, b.height * s4);
      ctx.restore();
      return;
    }
    const schwung = Bilder.holen("linealschwung-" + Math.min(3, Math.floor(fortschritt * 4))); // vier Bilder mit Schweif, zeigen nach rechts (#89)
    if (schwung) {
      const s5 = 5; // so groß wie bisher das Lineal (5-fach); der Griff liegt im Bild bei (13, 16)
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(px, py);
      ctx.rotate(basis);
      ctx.drawImage(schwung, -8 * s5, -16 * s5, schwung.width * s5, schwung.height * s5);
      ctx.restore();
      return;
    }
    const radius = 1.5 * this.KACHEL_B;
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(255, 255, 255, 0.8)";
    ctx.shadowBlur = 10;
    for (let n = 0; n < 4; n++) { // Schweif: vier immer hellere Stücke des Bogens
      const von = winkel - (4 - n) * 0.16, bis = winkel - (3 - n) * 0.16;
      ctx.strokeStyle = "rgba(255, 255, 255, " + (0.12 + 0.16 * n) + ")";
      ctx.lineWidth = 12 + 3 * n;
      ctx.beginPath();
      ctx.ellipse(px, py, radius, radius * 0.75, 0, Math.max(basis - halb, von), Math.max(basis - halb, bis));
      ctx.stroke();
    }
    const b = Bilder.holen("lineal");
    if (b) {
      ctx.imageSmoothingEnabled = false;
      const gr = b.width * 5;
      ctx.translate(px, py);
      ctx.rotate(winkel);
      ctx.translate(0.8 * this.KACHEL_B, 0);
      ctx.rotate(Math.PI / 4); // die Diagonale des Bildes (rechts oben) liegt jetzt entlang der Schlagrichtung
      ctx.drawImage(b, 0, 0, b.width, b.height, -gr / 2, -gr / 2, gr, gr);
    } else {
      ctx.strokeStyle = "#e8c36a";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(winkel) * 20, py + Math.sin(winkel) * 20);
      ctx.lineTo(px + Math.cos(winkel) * 130, py + Math.sin(winkel) * 130);
      ctx.stroke();
    }
    ctx.restore();
  },

  // Trefferbereich des Nahkampfs: Schlagbild (zeigt nach rechts), in Schlagrichtung gedreht (in 90°-Schritten, bleibt scharf),
  // blendet aus. Ohne Bild: halbtransparenter Kreis (auf dem Boden eine Ellipse).
  schlag(ctx, s) {
    if (!s.schlag) return;
    const k = s.schlag;
    const p = this.bildschirm(k.x, k.y);
    const alpha = 0.25 + 0.45 * (k.ticksRest / Kern.SCHLAG_DAUER);
    const film = Bilder.filmBild && Bilder.filmBild("schlag", Bilder.filmAnteil("schlag", 1 - k.ticksRest / Kern.SCHLAG_DAUER), "schlag");
    const b = Bilder.holen(film || "schlag");
    if (b) {
      const viertel = Math.abs(k.rx) >= Math.abs(k.ry) ? (k.rx >= 0 ? 0 : 2) : (k.ry >= 0 ? 1 : 3);
      const gr = b.width * this.SKALIERUNG;
      ctx.save();
      ctx.globalAlpha = film ? 0.9 : Math.min(1, alpha + 0.3);
      ctx.translate(Math.round(p.x), Math.round(p.y - gr / 4)); // Bildmitte etwas über dem Boden
      ctx.rotate((viertel * Math.PI) / 2);
      ctx.drawImage(b, 0, 0, b.width, b.height, -gr / 2, -gr / 2, gr, gr);
      ctx.restore();
      this.linealSchwung(ctx, s);
      return;
    }
    ctx.fillStyle = "rgba(255, 240, 160, " + alpha + ")";
    ctx.strokeStyle = "rgba(255, 255, 255, " + Math.min(1, alpha + 0.2) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, k.radius * this.KACHEL_B, k.radius * this.KACHEL_H, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    this.linealSchwung(ctx, s);
  },

  // Geschoss-Farben je Muster der Glocke (Kontrast auch am Beamer: kräftige, verschiedene Farben mit hellem Leuchten). Ohne Muster: das Bild unverändert.
  GESCHOSS_FARBEN: { spirale: "#ffd84a", gegenlauf: "#2fd7ff", luecken: "#ff3b6b", faecher: "#ff9a3c", ring: "#b9ff4a", eintritt: "#ffffff", netz: "#ff7bd8", netzquer: "#b98cff" },
  // Der Papierflieger in der Farbe des Musters, mit hellem Leuchten und dunklem Rand; einmal gezeichnet und gemerkt (kein Filter je Geschoss: im Finale fliegen hunderte).
  fliegerMit(muster) {
    const flieger = Bilder.holen("papierflieger");
    const farbe = this.GESCHOSS_FARBEN[muster];
    if (!flieger || !farbe) return flieger ? this.fliegerBilder["-"] || (this.fliegerBilder["-"] = this.fliegerSkaliert(flieger)) : null;
    if (this.fliegerBilder[muster]) return this.fliegerBilder[muster];
    const gr = flieger.width * this.SKALIERUNG, rand = 6;
    const k = document.createElement("canvas");
    k.width = k.height = gr + 2 * rand;
    const c = k.getContext("2d");
    c.imageSmoothingEnabled = false;
    const m = k.width / 2;
    const glanz = c.createRadialGradient(m, m, 1, m, m, m); // helles Leuchten in der Farbe des Musters
    glanz.addColorStop(0, farbe + "cc");
    glanz.addColorStop(1, farbe + "00");
    c.fillStyle = glanz;
    c.fillRect(0, 0, k.width, k.height);
    const tmp = document.createElement("canvas"); // Flieger in der Farbe: erst als Fläche mit Rand, dann das Bild heller darüber
    tmp.width = tmp.height = gr;
    const t = tmp.getContext("2d");
    t.imageSmoothingEnabled = false;
    t.drawImage(flieger, 0, 0, gr, gr);
    t.globalCompositeOperation = "source-atop";
    t.fillStyle = farbe;
    t.globalAlpha = 0.75;
    t.fillRect(0, 0, gr, gr);
    const umriss = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
    c.save();
    c.filter = "brightness(0)"; // dunkler Rand: hebt das Geschoss auch vor hellem Boden ab
    for (const [dx, dy] of umriss) c.drawImage(tmp, rand + dx, rand + dy);
    c.restore();
    c.drawImage(tmp, rand, rand);
    return (this.fliegerBilder[muster] = k);
  },
  fliegerSkaliert(bild) {
    const gr = bild.width * this.SKALIERUNG;
    const k = document.createElement("canvas");
    k.width = k.height = gr;
    const c = k.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.drawImage(bild, 0, 0, gr, gr);
    return k;
  },

  // Tintenstrahl (#60), nur Darstellung: dicke dunkelblaue Linie mit hellem Kern, in den letzten Ticks dünner.
  strahlen(ctx, zustand) {
    for (const st of zustand.strahlen || []) {
      const a = this.bildschirm(st.x, st.y), b = this.bildschirm(st.ex, st.ey), dauer = Kern.AKTIVE[st.typ].strahl.dauer;
      const breite = 4 + 10 * Math.min(1, st.rest / (dauer * 0.5));
      ctx.save();
      ctx.lineCap = "round";
      if (st.blend) { // Blendstrahl (#70): gelber Lichtsaum um die Tinte
        ctx.strokeStyle = "rgba(255, 236, 120, 0.55)";
        ctx.lineWidth = breite * 2.2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y - 24); ctx.lineTo(b.x, b.y - 24); ctx.stroke();
      }
      ctx.strokeStyle = "#1c1f5e";
      ctx.lineWidth = breite;
      ctx.beginPath(); ctx.moveTo(a.x, a.y - 24); ctx.lineTo(b.x, b.y - 24); ctx.stroke();
      ctx.strokeStyle = "#8a90ff";
      ctx.lineWidth = breite * 0.4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y - 24); ctx.lineTo(b.x, b.y - 24); ctx.stroke();
      ctx.restore();
    }
  },

  // Flächenbild 64×32 (PR #91): die gemalte Ellipse liegt genau auf der Fläche mit den Halbachsen rx, ry. false: kein Bild da.
  flaechenBild(ctx, name, p, rx, ry, alpha) {
    const b = name && Bilder.holen(name);
    if (!b) return false;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(b, 1, 1, b.width - 2, b.height - 2, p.x - rx, p.y - ry, 2 * rx, 2 * ry); // außen ein Pixel Luft im Bild
    ctx.restore();
    return true;
  },

  // Bodenzonen (#61), nur Darstellung: Ellipse in der Farbe des Gegenstands, gefüllt und mit Rand; in den letzten 60 Ticks blinkt sie.
  bodenzonen(ctx, zustand) {
    for (const z of zustand.zonen || []) {
      const a = Kern.AKTIVE[z.typ];
      if (!a || !a.zone) continue;
      if (z.rest < 60 && Math.floor(z.rest / 6) % 2 === 1) continue;
      const p = this.bildschirm(z.x, z.y), rx = a.zone.radius * this.KACHEL_B, ry = a.zone.radius * this.KACHEL_H;
      if (this.flaechenBild(ctx, z.kleb ? "zone-kleber" : { kreidestaub: "zone-kreide", zirkelfalle: "zone-zirkel" }[z.typ], p, rx, ry, a.zone.folgt ? 0.7 : 1)) continue; // PR #91
      ctx.save();
      ctx.globalAlpha = a.zone.folgt ? 0.35 : 0.5;
      ctx.fillStyle = a.farbe;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = a.zone.fest ? "#2a2d38" : "#ffffff"; // Zirkelfalle: dunkler Kreis
      ctx.lineWidth = 3;
      if (a.zone.fest) ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  },

  // Raum-Objekte (#68), nur Darstellung: Zielmarke (Ring, der sich zuzieht), Pappaufsteller (Figur mit Pappe), Ordner (Schild), Automat (Kasten mit Ball); in den letzten 60 Ticks blinken sie.
  raumObjekte(ctx, zustand) {
    for (const o of zustand.objekte || []) {
      const a = Kern.AKTIVE[o.typ];
      if (!a) continue;
      if (o.art !== "marke" && o.rest < 60 && Math.floor(o.rest / 6) % 2 === 1) continue;
      const p = this.bildschirm(o.x, o.y);
      ctx.save();
      if (o.art === "marke") {
        const m = a.marke, anteil = Math.max(0, Math.min(1, o.rest / m.verzoegerung)), rx = m.radius * this.KACHEL_B, ry = m.radius * this.KACHEL_H;
        const marke = this.flaechenBild(ctx, "zielmarke", p, rx, ry, 1);
        ctx.globalAlpha = marke ? 0 : 0.25;
        ctx.fillStyle = a.farbe;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = a.farbe; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * (1 - anteil), ry * (1 - anteil), 0, 0, Math.PI * 2); ctx.stroke(); // wächst bis zum Rand: dann schlägt es ein
      } else {
        const gr = Bilder.holen("ding-" + o.typ) ? 48 : 40, box = a[o.art], leben = o.art === "attrappe" ? o.leben / box.leben : 1;
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath(); ctx.ellipse(p.x, p.y, gr * 0.45, gr * 0.2, 0, 0, Math.PI * 2); ctx.fill();
        if (!this.dingBild(ctx, o.typ, p.x - gr / 2, p.y - gr, gr)) { ctx.fillStyle = a.farbe; ctx.fillRect(p.x - gr / 3, p.y - gr * 0.8, gr * 0.66, gr * 0.8); }
        if (o.art === "attrappe") { ctx.fillStyle = "#333845"; ctx.fillRect(p.x - gr / 3, p.y - gr - 8, gr * 0.66, 5); ctx.fillStyle = "#6bbf6b"; ctx.fillRect(p.x - gr / 3, p.y - gr - 8, gr * 0.66 * Math.max(0, leben), 5); }
      }
      ctx.restore();
    }
  },

  // Geschoss: kleine Papierkugel mit Schatten am Boden; sie schwebt ein Stück über dem Boden.
  knall(ctx, k) {
    const p = this.bildschirm(k.x, k.y), anteil = Math.max(0, Math.min(1, k.rest / Kern.KNALL_DAUER));
    ctx.save();
    ctx.globalAlpha = Math.min(1, anteil + 0.2);
    if (k.art === "blitz") {
      const q = this.bildschirm(k.x2, k.y2), h = this.GESCHOSS_HOEHE;
      ctx.strokeStyle = "#f0d030";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h);
      ctx.lineTo((p.x + q.x) / 2 + 6, (p.y + q.y) / 2 - h - 6);
      ctx.lineTo((p.x + q.x) / 2 - 6, (p.y + q.y) / 2 - h + 6);
      ctx.lineTo(q.x, q.y - h);
      ctx.stroke();
    } else {
      const rx = k.radius * this.KACHEL_B * (1.2 - 0.4 * anteil);
      const film = k.art === "klecks" && Bilder.filmBild && Bilder.filmBild("klecks", Bilder.filmAnteil("klecks", 1 - anteil), "klecks-0");
      if (film) { const b = Bilder.holen(film), w = rx * 2.7, h = (w * b.height) / b.width; ctx.drawImage(b, p.x - w / 2, p.y - h * 0.55, w, h); ctx.restore(); return; }
      const klecks = k.art === "klecks" && Bilder.holen("klecks-" + Math.min(2, Math.floor((1 - anteil) * 3))); // PR #91: drei Bilder, der Fleck wächst und zerspritzt
      if (klecks) { ctx.drawImage(klecks, p.x - rx, p.y - rx, 2 * rx, 2 * rx); ctx.restore(); return; }
      ctx.fillStyle = k.art === "farbfleck" ? "rgba(200,240,40,0.45)" : k.art === "klecks" ? "rgba(42,107,208,0.45)" : "rgba(74,168,232,0.45)"; // #67: Farbenfleck in Textmarker-Gelbgrün
      ctx.strokeStyle = k.art === "farbfleck" ? "#c8f028" : k.art === "klecks" ? "#2a6bd0" : "#4aa8e8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, rx * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },

  // Geschossbild (PR #91), Mitte (x, y), Kantenlänge gr, wahlfrei gedreht. false: kein Bild da.
  geschossBild(ctx, name, x, y, gr, winkel) {
    const b = Bilder.holen(name);
    if (!b) return false;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (winkel) ctx.rotate(winkel);
    ctx.drawImage(b, -gr / 2, -gr / 2, gr, gr);
    ctx.restore();
    return true;
  },

  geschoss(ctx, g) {
    const f = this.farben;
    const p = this.bildschirm(g.x, g.y);
    const r = Math.max(4, g.radius * this.KACHEL_B);
    if (g.flamme) { // Flamme des Bunsenbrenners (#61): orange mit hellem Kern, flackert
      const fl = 1 + 0.2 * Math.sin(this.jetzt * 0.8), h = this.GESCHOSS_HOEHE;
      const film = this.film("flamme", (g.id || 0) * 97, "flamme-0");
      if (film) { // 20 × 24 Bildpunkte, Mitte der Flamme bei (10, 15)
        const b = Bilder.holen(film), k = Math.max(32, r * 3.2) / 16;
        this.lichtschein(ctx, "255,140,50", p.x, p.y - h, 20 * k, 1);
        ctx.drawImage(b, Math.round(p.x - 10 * k), Math.round(p.y - h - 15 * k), b.width * k, b.height * k);
        return;
      }
      if (this.geschossBild(ctx, "flamme-" + Math.floor(this.jetzt / 4) % 4, p.x, p.y - h, Math.max(32, r * 3.2))) return; // PR #91
      ctx.fillStyle = "#e8402a";
      ctx.beginPath(); ctx.arc(p.x, p.y - h, r * 1.6 * fl, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f6b73c";
      ctx.beginPath(); ctx.arc(p.x, p.y - h, r * 1.1 * fl, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff4b0";
      ctx.beginPath(); ctx.arc(p.x, p.y - h, r * 0.5, 0, Math.PI * 2); ctx.fill();
      return;
    }
    ctx.fillStyle = f.schatten;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (g.von === "gegner" && typeof Nacht !== "undefined" && Nacht.geschoss(this, ctx, g)) return; // #113
    if (g.von === "gegner" && (g.muster === "ball" || this.ballmaschine)) { // Geschoss der Ballmaschine (#33/#34): Tennisball, dreht sich, schwebt
      const bildName = Bilder.ballBildName(this.ballmaschine ? this.ballmaschine.phase : null, this.jetzt + Math.floor((g.x + g.y) * 5));
      const ball = Bilder.holen(bildName) || Bilder.holen("tennisball");
      if (ball) {
        const sk = this.SKALIERUNG;
        ctx.drawImage(ball, Math.round(p.x - ball.width * sk / 2), Math.round(p.y - this.GESCHOSS_HOEHE - ball.height * sk / 2), ball.width * sk, ball.height * sk);
        return;
      }
      const br = Math.max(6, g.radius * this.KACHEL_B * 1.35);
      const bx = Math.round(p.x), by = Math.round(p.y - this.GESCHOSS_HOEHE);
      ctx.fillStyle = "#101018";
      ctx.beginPath();
      ctx.arc(bx, by, br + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#d7ff3a";
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff"; // Naht: zwei Bögen
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx - br * 1.1, by, br * 0.95, -0.9, 0.9);
      ctx.moveTo(bx + br * 0.35, by - br * 0.8);
      ctx.arc(bx + br * 1.1, by, br * 0.95, Math.PI - 0.9, Math.PI + 0.9);
      ctx.stroke();
      return;
    }
    if (g.von === "gegner" && g.muster === "note") { // Note des Notenblatts (#75): schwarze Note mit Hals, kein Papierflieger
      const nx = Math.round(p.x), ny = Math.round(p.y - this.GESCHOSS_HOEHE);
      if (this.geschossBild(ctx, "note", nx, ny, Math.max(32, 2 * r + 6))) return; // PR #91
      ctx.fillStyle = "#f4f0e0";
      ctx.beginPath(); ctx.arc(nx, ny, r + 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#202030";
      ctx.beginPath(); ctx.ellipse(nx - 2, ny + 3, r * 0.9, r * 0.65, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(nx + r * 0.5, ny - r * 1.6, 2, r * 1.9 + 3);
      return;
    }
    if (g.von === "gegner" && g.muster === "ziffer") { // Ziffer des Funktionators (#117)
      const nx = Math.round(p.x), ny = Math.round(p.y - this.GESCHOSS_HOEHE), wert = Math.max(1, Math.min(9, Math.round(g.wert || 1)));
      if (this.geschossBild(ctx, "ziffer-" + wert, nx, ny, 32)) return;
      ctx.fillStyle = "#e5484d"; ctx.fillRect(nx - 12, ny - 12, 24, 24);
      ctx.fillStyle = "#fff4e0"; ctx.fillRect(nx - 8, ny - 8, 16, 16);
      return;
    }
    if (g.von === "gegner" && g.muster === "stunde") { // Stundenschlag der Turmuhr (#88): rote Kugel mit hellem und dunklem Rand (nicht golden: das wären Münzen)
      const nx = Math.round(p.x), ny = Math.round(p.y - this.GESCHOSS_HOEHE);
      if (this.geschossBild(ctx, "uhr-stunde-" + Math.floor(this.jetzt / 4) % 8, nx, ny, 40)) return; // rotes Zifferblatt, der Zeiger läuft (#116)
      for (const [farbe, radius] of [["#101018", r + 6], ["#ffffff", r + 4], ["#e8283c", r + 2], ["#ffd84a", r * 0.45]]) { ctx.fillStyle = farbe; ctx.beginPath(); ctx.arc(nx, ny, radius, 0, Math.PI * 2); ctx.fill(); }
      return;
    }
    if (g.von === "gegner") { // Gegner-Geschoss: Papierflieger, der in Flugrichtung zeigt (sonst ein rotes Viereck)
      const flieger = this.fliegerMit(g.muster);
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y - this.GESCHOSS_HOEHE));
      ctx.rotate(Math.atan2(g.vy * this.KACHEL_H, g.vx * this.KACHEL_B));
      if (flieger) {
        ctx.drawImage(flieger, -flieger.width / 2, -flieger.height / 2);
      } else {
        ctx.fillStyle = "#d9344a";
        ctx.fillRect(-r, -r * 0.6, r * 2, r * 1.2);
      }
      ctx.restore();
      return;
    }
    const wurfName = g.bombe ? (g.bombe.art === "mine" ? "knetmine" : "wasserbombe") : g.bumerang ? "bumerang" : null; // eigenes Geschossbild (PR #91), sonst das Bild der Wurfart
    const wurfFilm = wurfName === "wasserbombe" && this.film("wasserbombe", 0, "wurf-wasserbombe");
    const wurfBild = wurfFilm ? Bilder.holen(wurfFilm) : wurfName && (Bilder.holen("wurf-" + wurfName + (wurfName === "knetmine" ? "-" + (g.bombe.scharf ? Math.floor(this.jetzt / 6) % 2 : 0) : "")) || Bilder.holen("ding-" + wurfName));
    if (wurfBild) { // Bild der Wurfart (#89); eine scharfe Mine liegt am Boden und blinkt, der Bumerang dreht sich
      const scharf = g.bombe && g.bombe.scharf, gr = (wurfFilm ? wurfBild.width : 16) * this.SKALIERUNG;
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y - (scharf ? 6 : this.GESCHOSS_HOEHE)));
      if (scharf && Math.floor(this.jetzt / 6) % 2) { ctx.fillStyle = "rgba(255, 70, 70, 0.75)"; ctx.beginPath(); ctx.ellipse(0, 2, gr * 0.62, gr * 0.5, 0, 0, Math.PI * 2); ctx.fill(); }
      if (g.bumerang) ctx.rotate((this.jetzt || 0) * 0.4);
      ctx.drawImage(wurfBild, -gr / 2, -gr / 2, gr, gr);
      ctx.restore();
      return;
    }
    if (g.bombe) { // Wasserbombe (blauer Ballon) und Knetmine (rosa Klumpen, blinkt, wenn scharf) (#57; nur Darstellung)
      const mine = g.bombe.art === "mine", h = this.GESCHOSS_HOEHE;
      ctx.fillStyle = mine ? (g.bombe.scharf && Math.floor(this.jetzt / 6) % 2 ? "#ff5a9a" : "#d86ab0") : "#4aa8e8";
      ctx.beginPath(); ctx.ellipse(p.x, p.y - (mine && g.bombe.scharf ? 4 : h), r * 1.5, r * (mine ? 0.9 : 1.7), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.beginPath(); ctx.arc(p.x - r * 0.5, p.y - (mine && g.bombe.scharf ? 4 : h) - r * 0.5, r * 0.4, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (g.frist !== undefined) { // Spritzer der Wasserspritze (#57): kleiner blauer Tropfen
      if (this.geschossBild(ctx, "tropfen", p.x, p.y - this.GESCHOSS_HOEHE, 24)) return; // PR #91
      ctx.fillStyle = "#6fd0f0";
      ctx.beginPath(); ctx.arc(p.x, p.y - this.GESCHOSS_HOEHE, Math.max(3, r), 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (g.abgelenkt) { // von der Lineal-Parade umgedrehtes Geschoss (#58): helle Spur mit hellem Kern
      if (this.geschossBild(ctx, "abgelenkt", p.x, p.y - this.GESCHOSS_HOEHE, 32, Math.atan2(g.vy * this.KACHEL_H, g.vx * this.KACHEL_B))) return; // PR #91: Schweif nach hinten
      ctx.fillStyle = "rgba(255, 240, 150, 0.9)";
      ctx.beginPath(); ctx.arc(p.x, p.y - this.GESCHOSS_HOEHE, r * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d9344a";
      ctx.beginPath(); ctx.arc(p.x, p.y - this.GESCHOSS_HOEHE, r * 0.8, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (g.bumerang) { // Bumerang-Lineal (#56): ein drehendes Winkelstück (nur Darstellung)
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y - this.GESCHOSS_HOEHE));
      ctx.rotate((this.jetzt || 0) * 0.4);
      ctx.strokeStyle = "#7a4b1f";
      ctx.lineWidth = Math.max(4, r * 1.1);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-r * 2, -r * 1.4);
      ctx.lineTo(0, r * 0.6);
      ctx.lineTo(r * 2, -r * 1.4);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (g.welle > 0 && (g.vx || g.vy)) this.wellenSpur(ctx, g); // #97: Grafikrechner: kurze Sinusspur hinter dem Flieger
    const farbe = Bilder.kugelFarbe(g, (this.figurenJetzt || [])[g.figur], !!this.ballmaschine); // farbige Papierkugel (#89): rund und dunkel umrandet; Gegner werfen Flieger, Noten oder Tennisbälle
    const bunt = Bilder.holen(Bilder.kugelBildName(farbe, this.jetzt)) || Bilder.holen("papierkugel-" + farbe);
    if (bunt) {
      const gr = Math.round(bunt.width * 1.5 * Math.max(g.gross || 1, g.radius / Kern.GESCHOSS_RADIUS));
      const wx = (g.vx || 0) * this.KACHEL_B, wy = (g.vy || 0) * this.KACHEL_H, tempo = Math.hypot(wx, wy); // Schweif: blasse, kleiner werdende Nachbilder hinter der Kugel
      if (tempo > 0) {
        const alpha = ctx.globalAlpha, zahl = farbe === "gold" || farbe === "orange" ? 4 : 2;
        for (let n = zahl; n > 0; n--) {
          const q = gr * (1 - 0.17 * n);
          ctx.globalAlpha = alpha * (0.36 - 0.075 * n);
          ctx.drawImage(bunt, Math.round(p.x - (wx / tempo) * gr * 0.36 * n - q / 2), Math.round(p.y - this.GESCHOSS_HOEHE - (wy / tempo) * gr * 0.36 * n - q / 2), q, q);
        }
        ctx.globalAlpha = alpha;
      }
      ctx.drawImage(bunt, Math.round(p.x - gr / 2), Math.round(p.y - this.GESCHOSS_HOEHE - gr / 2), gr, gr);
      return;
    }
    const kugel = Bilder.holen("papierkugel");
    if (kugel) { // Bildmitte = Kugelmitte; Dicker Wälzer (#55, Feld gross) und geladener Flieger (#56, größerer Radius): der größere Faktor zählt
      const gr = kugel.width * this.SKALIERUNG * Math.max(g.gross || 1, g.radius / Kern.GESCHOSS_RADIUS);
      ctx.drawImage(kugel, Math.round(p.x - gr / 2), Math.round(p.y - this.GESCHOSS_HOEHE - gr / 2), gr, gr);
      return;
    }
    ctx.fillStyle = f.papier;
    ctx.strokeStyle = f.papierRand;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - this.GESCHOSS_HOEHE, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = f.papierRand; // Knitterfalte
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.5, p.y - this.GESCHOSS_HOEHE - r * 0.2);
    ctx.lineTo(p.x + r * 0.2, p.y - this.GESCHOSS_HOEHE + r * 0.5);
    ctx.stroke();
  },

  // Spur des Grafikrechners (#97): die letzten Ticks der Sinuswelle zurückgerechnet (Ort − k·Richtung − Querversatz), grün gepunktet
  wellenSpur(ctx, g) {
    const W = Kern.WELLE, l = Math.hypot(g.vx, g.vy), nx = -g.vy / l, ny = g.vx / l;
    ctx.save();
    ctx.fillStyle = "#1fbf6a";
    ctx.strokeStyle = "#0c4a2a";
    ctx.lineWidth = 1;
    for (let k = 2; k <= 18; k += 2) {
      const d = W.amplitude * (Math.sin(W.frequenz * g.welle) - Math.sin(W.frequenz * (g.welle - k)));
      const q = this.bildschirm(g.x - k * g.vx - nx * d, g.y - k * g.vy - ny * d);
      ctx.globalAlpha = 1 - k / 22;
      ctx.beginPath();
      ctx.arc(q.x, q.y - this.GESCHOSS_HOEHE, 4.5 - k / 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },

  // Richtung und Laufbild der Figur aus der Bewegung seit dem letzten Zeichnen ableiten (Merker liegt hier, nicht im Kern).
  laufbild(s, nr) {
    const m = this.merker[nr] || (this.merker[nr] = { x: s.x, y: s.y, richtung: "unten", weg: 0 });
    const dx = s.x - m.x, dy = s.y - m.y;
    if (dx !== 0 || dy !== 0) {
      m.richtung = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "rechts" : "links") : (dy > 0 ? "unten" : "oben");
      m.weg += Math.hypot(dx, dy);
      m.stand = false;
      m.ruhe = 0;
    } else { m.stand = true; m.ruhe = (m.ruhe || 0) + 1; }
    m.x = s.x;
    m.y = s.y;
    // Stehen: Standbild (Bild 0) in der letzten Richtung; Laufen: vier Bilder im Wechsel
    return m.richtung + "-" + (m.stand ? 0 : Math.floor(m.weg / this.SCHRITT_LAENGE) % 4);
  },

  // Figur: Schatten am Boden (Fußpunkt = x/y), Bild bzw. Körper und Kopf darüber.
  figur(ctx, s, nr) {
    if (this.abgangLaeuft) { this.abgangFigur(ctx, s, nr); return; }
    ctx.save();
    if (s.unverwundbar > 0 && Math.floor(s.unverwundbar / 4) % 2 === 0) ctx.globalAlpha = 0.35; // blinkt nach einem Treffer
    if (s.herzen <= 0 && this.geist(ctx, s, nr)) { ctx.restore(); return; }
    if (s.herzen <= 0) this.geistStil(ctx); // Koop: wer am Boden liegt, schaut als Geist zu
    if ((s.rolle || 0) > 0) this.rolleZeichnen(ctx, s, nr);
    else this.figurZeichnen(ctx, s, nr);
    if (s.umschlag > 0 && !s.umschlagWeg && s.herzen > 0) this.umschlagHuelle(ctx, s); // Schutzumschlag (#58)
    ctx.restore();
  },

  // Schutzumschlag (#58), nur Darstellung: eine durchsichtige blaue Hülle um die Figur, solange sie in diesem Raum noch einen Treffer abfängt.
  umschlagHuelle(ctx, s) {
    const p = this.bildschirm(s.x, s.y), h = 14 * this.SKALIERUNG;
    const rx = 0.62 * this.KACHEL_B, ry = 0.95 * h + 6, huelle = Bilder.holen(this.filmOder("schutzhuelle"));
    if (huelle) { ctx.drawImage(huelle, p.x - rx - 2, p.y - h - ry - 2, 2 * rx + 4, 2 * ry + 4); return; } // PR #91
    ctx.save();
    ctx.fillStyle = "rgba(111, 168, 232, 0.22)";
    ctx.strokeStyle = "rgba(168, 205, 245, 0.95)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y - h, 0.62 * this.KACHEL_B, 0.95 * h + 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  },

  // Notfallknopf (#58), nur Darstellung: ein heller Blitz über dem Raum und ein wachsender roter Ring um die Figur, solange notfallZeigen läuft.
  notfallWirkung(ctx, zustand) {
    for (const s of zustand.spieler) {
      if (!(s.notfallZeigen > 0)) continue;
      const fort = 1 - s.notfallZeigen / Kern.NOTFALL_ZEIGEN, p = this.bildschirm(s.x, s.y), g = this.groesse(zustand.raum);
      ctx.save();
      ctx.globalAlpha = 0.5 * (1 - fort);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect((this.versatz || { x: 0 }).x, (this.versatz || { y: 0 }).y, g.breite, g.hoehe); // der ganze Bildschirm (#82: mit Kameraversatz)
      ctx.globalAlpha = 1 - fort;
      ctx.strokeStyle = "#e0403c";
      ctx.lineWidth = 8 * (1 - fort) + 2;
      const nrx = (0.5 + 9 * fort) * this.KACHEL_B, nry = (0.5 + 9 * fort) * this.KACHEL_H, ring = Bilder.holen("notfallring");
      if (ring) ctx.drawImage(ring, p.x - nrx, p.y - nry, 2 * nrx, 2 * nry); // PR #91
      else { ctx.beginPath(); ctx.ellipse(p.x, p.y, nrx, nry, 0, 0, Math.PI * 2); ctx.stroke(); }
      if (Kern.aktiveSynergien(s).includes("alarmwelle")) { // #67 Alarmwelle: zweiter, gelber Ring wächst bis zur Weite der Trillerpfeife
        ctx.strokeStyle = "#f2d95c";
        ctx.beginPath(); ctx.ellipse(p.x, p.y, (0.3 + (Kern.AKTIVE.trillerpfeife.weite - 0.3) * fort) * this.KACHEL_B, (0.3 + (Kern.AKTIVE.trillerpfeife.weite - 0.3) * fort) * this.KACHEL_H, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  },

  // === Symbolleiste (#115): eine Reihe kleiner Felder auf der unteren Wand: Münzen, Fähigkeit mit Ladung, Rolle, Stoß, Wurfart, Schutz ===
  // Ein Schleier läuft beim Aufladen nach oben weg, bereit = goldener Strich. Die Taste steht nur in den ersten Sekunden daneben (HINWEIS_DAUER).
  SYMBOL: 34, HINWEIS_DAUER: 480,
  symbole(zustand, s, touch) {
    if (!s || s.herzen <= 0) return [];
    const liste = [], d = Kern.AKTIVE[s.aktiv], blinkt = (s.signal || 0) > 0 && Math.floor(s.signal / 4) % 2 === 1;
    const taste = (aktion, sonst) => (touch ? "" : this.taste(aktion, sonst));
    if (d) { // Fähigkeit (#42); Büroklammer-Schwarm (#68): ab mindest Stück im Glas
      const voll = (s.ladung || 0) >= (d.schwarm ? d.schwarm.mindest : d.ladung);
      liste.push({ art: "aktiv", ding: s.aktiv, ersatz: d.bild.split("/")[1], farbe: d.farbe, voll: voll ? 1 : 0, glanz: voll, rot: blinkt, stufen: d.ladung, geladen: s.ladung || 0, taste: voll ? taste("aktiv", "Leertaste") : "" });
    }
    const rollt = (s.rolle || 0) > 0, rolle = rollt ? 0 : 1 - (s.rolleWarten || 0) / (s.abklingRolle || Kern.ROLLE.abklingzeit); // Ausweichrolle (#53)
    liste.push({ art: "rolle", bild: "hud-rolle", farbe: "#ffca43", voll: rolle, taste: taste("rolle", "Shift") });
    liste.push({ art: "stoss", bild: this.filmOder("rueckstoss-bereit"), farbe: "#8ff0f0", voll: 1 - (s.rueckstossRest || 0) / Kern.RUECKSTOSS.abklingzeit }); // Rückstoß des Schlags (#38)
    const w = Kern.SCHAETZE[s.wurfart];
    if (w) liste.push({ art: "wurfart", ding: s.wurfart, farbe: w.farbe, voll: 1, still: true }); // Wurfart (#56)
    if (s.notfallMax > 0) { const n = Kern.notfallVorrat(s, zustand.schule); liste.push({ art: "notfall", ding: "notfallknopf", farbe: "#e0403c", voll: n > 0 ? 1 : 0, zahl: n, taste: n > 0 ? taste("notfall", "Q") : "" }); } // Schutz (#58)
    if (s.umschlag > 0) liste.push({ art: "umschlag", ding: "schutzumschlag", farbe: "#6fa8e8", voll: s.umschlagWeg ? 0 : 1 });
    if (s.alarm > 0) liste.push({ art: "alarm", ding: "alarmfolie", farbe: "#f2d95c", voll: s.alarmWeg ? 0 : 1 });
    return liste;
  },
  // true, solange der Hinweis auf eine Taste neu ist (Merker nur für die Anzeige; ein neuer Lauf beginnt von vorn)
  hinweisNeu(schluessel, tick) {
    const m = this.hinweisMerker || (this.hinweisMerker = {});
    if (m[schluessel] === undefined || tick < m[schluessel]) m[schluessel] = tick;
    return tick - m[schluessel] < this.HINWEIS_DAUER;
  },
  symbolLeiste(ctx, zustand, s, g) {
    if (zustand.phase === "titel") return;
    const touch = document.body.classList.contains("touch") || matchMedia("(pointer: coarse)").matches;
    const gr = this.SYMBOL, y = g.hoehe - gr, tick = zustand.tick || 0;
    ctx.save();
    ctx.globalAlpha = this.anzeigeDeckung(zustand, 0, 440, y + 6, g.hoehe + 60);
    ctx.font = Rahmen.schrift(20);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    // Münzen (#45): eine Münze, dahinter der Stand je Figur in ihrer Farbe
    const muenze = Bilder.holen("muenze-0");
    if (muenze) ctx.drawImage(muenze, 4, y + 6, 24, 24);
    else { ctx.fillStyle = "#ffd640"; ctx.fillRect(8, y + 10, 16, 16); }
    let x = 32;
    zustand.spieler.forEach((f, k) => { if (!f.raus) x += this.freieSchrift(ctx, String(f.muenzen || 0), x, y + 19, this.FIGUR_FARBEN[k]) + 10; });
    x = Math.max(74, Math.ceil(x / 2) * 2);
    for (const e of this.symbole(zustand, s, touch)) {
      const voll = Math.max(0, Math.min(1, e.voll)), bereit = voll >= 1;
      const text = e.taste && this.hinweisNeu(e.art + (e.ding || ""), tick) ? e.taste : "", pips = e.stufen ? 12 : 0;
      const breite = gr + pips + (text ? Math.ceil(ctx.measureText(text).width) + 12 : 0);
      Rahmen.feld(ctx, x, y, breite, gr - 2, { rand: e.rot ? "#ff4040" : e.glanz ? "#ffca43" : undefined });
      if (e.art === "wurfart" && s.aufladen > 0 && (s.lade || 0) > 0) { // Aufgeladener Wurf (#56): Ladebalken über der Leiste, voll = gelb
        const A = Kern.SCHAETZE.aufladewurf.flug;
        Rahmen.balken(ctx, x, y - 12, 120, 8, s.lade / A.max, s.lade >= A.max ? "#ffca43" : "#e64b42", { leer: "#1b2233" });
      }
      this.symbolBild(ctx, e, x + 1, y);
      if (!bereit) { ctx.fillStyle = "rgba(20,16,34,0.72)"; ctx.fillRect(x + 2, y + 2, gr - 4, Math.round((gr - 6) * (1 - voll))); }
      if (!e.still) { ctx.fillStyle = bereit ? e.farbe : "#5a5f6e"; ctx.fillRect(x + 2, y + gr - 5, gr - 4, 3); }
      if (e.zahl !== undefined) this.freieSchrift(ctx, String(e.zahl), x + gr - 13, y + gr - 12);
      if (pips) { // Ladung: ein Kästchen je Raum, von unten nach oben
        const h = Math.floor((gr - 6) / e.stufen);
        for (let k = 0; k < e.stufen; k++) { ctx.fillStyle = k < e.geladen ? e.farbe : "#46506a"; ctx.fillRect(x + gr, y + gr - 4 - (k + 1) * h + 1, 8, h - 1); }
      }
      if (text) { ctx.fillStyle = "#ffca43"; ctx.fillText(text, x + gr + pips + 4, y + gr / 2 + 1); }
      x += breite + 6;
    }
    ctx.restore();
  },
  symbolBild(ctx, e, x, y) {
    const b = e.bild ? Bilder.holen(e.bild) : Bilder.holen("ding-" + e.ding), rand = b ? b.rand || 0 : 0;
    if (b) { ctx.drawImage(b, x - 2 * rand, y - 2 * rand, 32 + 4 * rand, 32 + 4 * rand); return; }
    if (e.ding && this.ersatzBild(ctx, e.ding, x, y, 32)) return;
    const alt = e.ersatz && Bilder.holen(e.ersatz);
    if (alt) { ctx.drawImage(alt, x, y, 32, 32); return; }
    ctx.fillStyle = e.farbe;
    ctx.beginPath(); ctx.moveTo(x + 16, y + 4); ctx.lineTo(x + 28, y + 16); ctx.lineTo(x + 16, y + 28); ctx.lineTo(x + 4, y + 16); ctx.closePath(); ctx.fill();
  },

  // Banknachbar und Klassenmaskottchen laufen als Figuren mit (#109): Richtung und Schritt aus der Bewegung seit dem letzten Bild (Merker nur für die Anzeige);
  // beim Wurf hebt der Banknachbar kurz den Arm in Wurfrichtung. false: Bilder fehlen, dann gilt das alte Bild.
  begleiterStand: {},
  begleiterLauf(ctx, b, s, nr, geschosse) {
    const name = { banknachbar: "banknachbar", klassenmaskottchen: "maskottchen" }[b.art];
    if (!name) return false;
    const seite = (x, y) => (Math.abs(x) > Math.abs(y) ? (x < 0 ? "links" : "rechts") : y < 0 ? "oben" : "unten");
    const m = this.begleiterStand[nr + name] || (this.begleiterStand[nr + name] = { x: b.x, y: b.y, r: "unten", bis: 0, wurf: 0 }), t = this.jetzt;
    const dx = b.x - m.x, dy = b.y - m.y, weg = Math.hypot(dx, dy);
    if (t < m.t) m.bis = m.wurf = 0; // neuer Lauf
    if (weg > 0.004) { if (weg < 1) { m.r = seite(dx, dy); m.bis = t + 4; } m.x = b.x; m.y = b.y; }
    m.t = t;
    if (name === "banknachbar") {
      const g = geschosse.find((k) => k.figur === nr && Math.hypot(k.x - b.x, k.y - b.y) < 0.9 && Math.abs((k.x - b.x) * k.vy - (k.y - b.y) * k.vx) < 0.12 * Math.hypot(k.vx, k.vy));
      if (g) { m.wurf = t + 9; m.wr = seite(g.vx, g.vy); }
    }
    const wirft = t < m.wurf, bild = Bilder.holen(name + "-" + (wirft ? m.wr + "-wurf" : m.r + "-" + (t < m.bis ? Math.floor(t / 6) % 4 : 0)));
    if (!bild) return false;
    const p = this.bildschirm(b.x, b.y), sk = this.SKALIERUNG, fuss = name === "banknachbar" ? this.FIGUR_FUSS : 2;
    ctx.fillStyle = this.farben.schatten;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, name === "banknachbar" ? 16 : 13, name === "banknachbar" ? 10 : 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(bild, Math.round(p.x - (bild.width / 2) * sk), Math.round(p.y - (bild.height - fuss) * sk), bild.width * sk, bild.height * sk);
    return true;
  },

  // Begleiter (#63): Banknachbar, Klassenmaskottchen, Radiergummi. Erst das eigene Bild (items/<id>.png), sonst eine einfache Code-Form (Rückfall, #22).
  begleiter(ctx, b, s, nr, geschosse) {
    if (s && this.begleiterLauf(ctx, b, s, nr, geschosse || [])) return;
    const d = Kern.GEGENSTAENDE[b.art] || Kern.SCHAETZE[b.art];
    const p = this.bildschirm(b.x, b.y);
    const gr = 22 * this.SKALIERUNG;
    ctx.fillStyle = this.farben.schatten;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const hoehe = b.art === "radiergummikreis" ? 12 : 4;
    const eigenes = b.art === "radiergummikreis" ? "ding-radiergummi" : "ding-" + b.art; // kreist um die Figur: der Radiergummi selbst, nicht das Zeichen der Karte
    if (this.bild(ctx, eigenes, p.x - 16, p.y - (b.art === "radiergummikreis" ? hoehe + 16 : 30))) return; // 16×16, vergrößert 32 px: mittig
    if (this.bild(ctx, d.bild.split("/")[1], p.x - gr / 2, p.y - hoehe - gr / 2)) return;
    ctx.save();
    ctx.fillStyle = d.farbe;
    ctx.strokeStyle = "#1a1c24";
    ctx.lineWidth = 2;
    if (b.art === "radiergummikreis") { // rosa Quader mit weißem Streifen
      ctx.fillRect(p.x - 9, p.y - hoehe - 5, 18, 10);
      ctx.strokeRect(p.x - 9, p.y - hoehe - 5, 18, 10);
      ctx.fillStyle = "#4a6fb5";
      ctx.fillRect(p.x - 3, p.y - hoehe - 5, 6, 10);
    } else { // kleiner Helfer: Körper und Kopf; das Maskottchen hat Ohren
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 8, 7, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y - 20, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (b.art === "klassenmaskottchen") {
        ctx.beginPath();
        ctx.arc(p.x - 5, p.y - 26, 3, 0, Math.PI * 2);
        ctx.arc(p.x + 5, p.y - 26, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  },

  // Ausweichrolle (#53), nur Darstellung: Wischspur hinter der Figur, die Figur dreht sich einmal um sich (in Rollrichtung) und ist leicht gestaucht.
  rolleZeichnen(ctx, s, nr) {
    const p = this.bildschirm(s.x, s.y);
    const dx = (s.rollRx || 0) * this.KACHEL_B, dy = (s.rollRy || 0) * this.KACHEL_H;
    const fort = (s.rolle || 0) / Kern.ROLLE.ticks; // 0 bis 1
    ctx.save();
    ctx.lineCap = "round";
    for (let k = 1; k <= 4; k++) { // Wischstreifen, nach hinten schwächer
      ctx.strokeStyle = "rgba(255,255,255," + (0.5 - 0.1 * k) + ")";
      ctx.lineWidth = 7 - k;
      ctx.beginPath();
      ctx.moveTo(p.x - dx * 0.25 * k + dy * 0.05 * k, p.y - 14 * this.SKALIERUNG * 0.5 - dy * 0.25 * k);
      ctx.lineTo(p.x - dx * 0.25 * (k + 1.2) + dy * 0.05 * k, p.y - 14 * this.SKALIERUNG * 0.5 - dy * 0.25 * (k + 1.2));
      ctx.stroke();
    }
    const mitte = p.y - 12 * this.SKALIERUNG; // Drehpunkt etwa in der Körpermitte
    ctx.translate(p.x, mitte);
    ctx.rotate(fort * Math.PI * 2 * ((s.rollRx || 0) < 0 ? -1 : 1));
    ctx.scale(1, 0.8);
    ctx.translate(-p.x, -mitte);
    this.figurZeichnen(ctx, s, nr);
    ctx.restore();
  },




  // Koop (#89): das Geist-Bild schwebt über einem Ring in der Farbe der Figur (so sieht man, wer es ist). false, wenn das Bild fehlt.
  geist(ctx, s, nr) {
    const b = Bilder.holen(this.filmOder("geist", nr * 300));
    if (!b) return false;
    const p = this.bildschirm(s.x, s.y), gr = b.width * this.SKALIERUNG;
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = this.FIGUR_FARBEN[nr] || "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 20, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.drawImage(b, Math.round(p.x - gr / 2), Math.round(p.y - gr - 2 + 4 * Math.sin(this.jetzt / 18)), gr, gr);
    return true;
  },

  // Koop (#20): Ein Geist ist halbtransparent und bläulich (nur Darstellung; im Kern kann er weder treffen noch getroffen werden).
  geistStil(ctx) {
    ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.5);
    ctx.filter = "grayscale(1) brightness(1.4) sepia(1) hue-rotate(155deg) saturate(3)";
  },

  // Welche Figur ist meine? Aus der Hülle (später aus der Verbindung, #19); ohne Angabe Figur 0.
  meineFigur(huelle) {
    return (huelle && huelle.meineFigur) || 0;
  },

  // Klicksperre (#93): Erscheinen neue Karten, zählen Klick, Tippen und Tasten erst nach KARTEN_SPERRE ms (sonst wählt man mitten im Werfen aus Versehen).
  // Nur Hülle (js/eingabe.js fragt hier nach), der Kern weiß nichts davon. Liefert den Rest der Sperre: 1 = gerade erschienen, 0 = frei.
  // Der Merker hängt an Karten und Stufe, nicht am Zustand: Online entsteht der Zustand beim Nachrechnen immer wieder neu.
  KARTEN_SPERRE: 700,
  kartenMerker: { karten: "", seit: 0 },
  uhr: () => performance.now(),
  kartenSperre(zustand, meine) {
    const liste = zustand && zustand.phase === "levelup" ? this.eigeneAuswahl(zustand, meine) : null;
    if (!liste) return 0;
    const nr = zustand.gewaehlt ? meine || 0 : zustand.wahlSpieler || 0;
    const karten = liste.join() + "|" + zustand.spieler[nr].stufe + (zustand.bossRush ? "|" + zustand.bossRush.nr : ""), jetzt = this.uhr();
    if (this.kartenMerker.karten !== karten) this.kartenMerker = { karten, seit: jetzt };
    return Math.max(0, 1 - (jetzt - this.kartenMerker.seit) / this.KARTEN_SPERRE);
  },

  // Die Karten zur Wahl, die diese Figur sieht: im Einzelspiel die Liste, im Koop (auswahl je Figur) ihre eigene – oder null, wenn sie schon gewählt hat.
  eigeneAuswahl(zustand, meine) {
    if (!zustand.auswahl) return null;
    return zustand.gewaehlt ? zustand.auswahl[meine || 0] : zustand.auswahl;
  },

  figurZeichnen(ctx, s, nr) {
    // Aussehen (#35): Feld "aussehen" der Figur (1 bis 5), sonst wie bisher nach der Nummer. Im Rausch (#36) die Power-Bilder (fehlt eins, das normale);
    // in der letzten Sekunde wechseln sie mit den normalen, als Warnung.
    const aussehen = s.aussehen || (nr % 2 + 1);
    let lauf = this.laufbild(s, nr || 0);
    const laufRichtung = lauf.split("-")[0];
    lauf = Bilder.blickRichtung(s, (this.zeiger || [])[nr || 0], laufRichtung, Date.now()) + lauf.slice(laufRichtung.length); // Blick zur Maus (#37), Beine laufen weiter
    const imRausch = s.rausch > 0 && (s.rausch > Kern.TICKS_PRO_SEKUNDE || Math.floor(s.rausch / 8) % 2 === 0);
    const bildName = ["spieler-" + aussehen + (imRausch ? "-power" : "") + "-" + lauf, "spieler-" + aussehen + "-" + lauf].find((n) => Bilder.holen(n)) || "spieler-" + aussehen + "-" + lauf;
    const f = this.farben;
    const p = this.bildschirm(s.x, s.y);
    const rx = s.radius * this.KACHEL_B;
    const ry = s.radius * this.KACHEL_H;
    ctx.fillStyle = f.schatten;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 1.1, ry * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    if (imRausch) { // goldener Schein am Boden, pulsiert
      ctx.fillStyle = "rgba(255,214,64," + (0.35 + 0.2 * Math.abs(Math.sin(this.jetzt / 8))) + ")";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.9, ry * 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bild: unten mittig am Fußpunkt (die freien Zeilen unter den Füßen werden abgezogen)
    const gr = 32 * this.SKALIERUNG;
    if (this.figurBild(ctx, bildName, aussehen, nr || 0, Math.round(p.x - gr / 2), Math.round(p.y - gr + this.FIGUR_FUSS * this.SKALIERUNG))) return;

    ctx.fillStyle = f.koerper;
    ctx.strokeStyle = f.koerperRand;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x - rx, p.y - this.KOERPER_OBEN, rx * 2, this.KOERPER_H, this.KOERPER_RUND);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = f.kopf;
    ctx.strokeStyle = f.kopfRand;
    ctx.beginPath();
    ctx.arc(p.x, p.y - this.KOPF_MITTE, rx * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (aussehen === 6) this.nerdZeichnen(ctx, p, rx); // #78: Code-Form des Nerds (ohne Bild): Pullunder und Brille
  },

  // Figurbild mit Leben: Der Oberkörper (Bildzeilen 0 bis 17) federt beim Laufen je Schritt und atmet im Stand, die Haare ziehen nach, dazu Blinzeln und Staub an den Füßen.
  figurBild(ctx, name, aussehen, nr, x, y) {
    const b = Bilder.holen(name);
    if (!b) return false;
    const m = this.merker[nr] || { stand: true, weg: 0 }, s = this.SKALIERUNG, steht = (m.ruhe === undefined ? 1 : m.ruhe) > 3, richtung = name.split("-").slice(-2)[0];
    let bild = b;
    const auge = [1, 2, 5].indexOf(aussehen), blick = ["unten", "links", "rechts"].indexOf(richtung);
    if (steht && auge >= 0 && blick >= 0 && Bilder.filmBild && Bewegung.blinzelt(this.jetzt, nr)) { // Augen zu: eigenes Bild (nur Standbild)
      const zu = Bilder.filmBild("blinzeln", auge * 6 + (name.includes("-power") ? 3 : 0) + blick, name);
      if (zu) bild = Bilder.holen(zu);
    }
    const tief = Math.round(s * Bewegung.kopf(m.weg, this.SCHRITT_LAENGE, this.jetzt, steht)); // Bildschirmpunkte, 0 bis 2
    const nach = steht ? 0 : Math.round(Math.sin((m.weg / this.SCHRITT_LAENGE) * Math.PI / 2 - 0.9)); // Haare: ein Bildschirmpunkt hin und her
    if (this.spiegelbilder) this.spiegelbilder.push({ bild, x, y, b: 32 * s, h: 32 * s, fuss: y + (32 - this.FIGUR_FUSS) * s });
    if (!steht) this.laufStaub(ctx, m, x + 16 * s, y + 30 * s, richtung);
    ctx.drawImage(bild, 0, 17, 32, 15, x, y + 17 * s, 32 * s, 15 * s);
    ctx.drawImage(bild, 0, 5, 32, 13, x, y + 5 * s + tief, 32 * s, 13 * s);
    ctx.drawImage(bild, 0, 0, 32, 6, x + nach, y + tief, 32 * s, 6 * s);
    return true;
  },
  // Kleine Staubwolke am hinteren Fuß, kurz nach jedem Schritt (hängt nur am gelaufenen Weg)
  laufStaub(ctx, m, x, y, richtung) {
    const u = (m.weg / (2 * this.SCHRITT_LAENGE)) % 1, s = this.SKALIERUNG;
    if (u > 0.6) return;
    const seite = Math.floor(m.weg / (2 * this.SCHRITT_LAENGE)) % 2 ? 1 : -1, hinten = richtung === "rechts" ? -1 : richtung === "links" ? 1 : 0;
    ctx.save();
    ctx.globalAlpha *= 0.55 * (1 - u / 0.6);
    ctx.fillStyle = "#b3d4d5";
    for (let k = 0; k < 3; k++) ctx.fillRect(Math.round(x + (hinten ? hinten * (5 + u * 12 + k * 2.5) : seite * 4 + (k - 1) * (2 + u * 7)) * s), Math.round(y - (u * (3 + 2 * (k % 2))) * s), s, s);
    ctx.restore();
  },

  // Nerd (#78): Pullunder über dem Körper, Brille vor dem Gesicht (nur Formen, bis ein Bild da ist)
  nerdZeichnen(ctx, p, rx) {
    ctx.fillStyle = "#3f7a4a"; // Pullunder: V-Ausschnitt in Grün
    ctx.beginPath();
    ctx.moveTo(p.x - rx, p.y - this.KOERPER_OBEN + 2);
    ctx.lineTo(p.x + rx, p.y - this.KOERPER_OBEN + 2);
    ctx.lineTo(p.x + rx, p.y - this.KOERPER_OBEN + this.KOERPER_H - 2);
    ctx.lineTo(p.x - rx, p.y - this.KOERPER_OBEN + this.KOERPER_H - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = this.farben.kopf;
    ctx.beginPath();
    ctx.moveTo(p.x - rx * 0.4, p.y - this.KOERPER_OBEN + 2);
    ctx.lineTo(p.x + rx * 0.4, p.y - this.KOERPER_OBEN + 2);
    ctx.lineTo(p.x, p.y - this.KOERPER_OBEN + this.KOERPER_H * 0.5);
    ctx.closePath();
    ctx.fill();
    const y = p.y - this.KOPF_MITTE, r = rx * 0.32; // Brille: zwei Gläser und ein Steg
    ctx.strokeStyle = "#14161c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x - rx * 0.36, y, r, 0, Math.PI * 2);
    ctx.moveTo(p.x + rx * 0.36 + r, y);
    ctx.arc(p.x + rx * 0.36, y, r, 0, Math.PI * 2);
    ctx.moveTo(p.x - rx * 0.36 + r, y);
    ctx.lineTo(p.x + rx * 0.36 - r, y);
    ctx.stroke();
  },

  // Nächste lebende Figur zu einem Gegner (nur Anzeige: Blickrichtung des Endgegners); null, wenn keine lebt.
  naechsteFigurFuer(e) {
    let best = null, bd = Infinity;
    for (const f of this.figurenJetzt || []) {
      if (f.herzen <= 0) continue;
      const d = (f.x - e.x) * (f.x - e.x) + (f.y - e.y) * (f.y - e.y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  },

  // Gegner: Schatten am Boden, Bild mit zwei Laufbildern im Wechsel (sonst eine Form in der Farbe des Typs).
  // Nach einem Treffer blinkt er: jedes zweite Bild als weiße Fläche.
  gegner(ctx, e) {
    const typ = Kern.GEGNERTYPEN[e.typ];
    if (e.typ === "schule") { Nacht.schule(this, ctx, e); return; } // #113: ihr Gesicht gehört zur Wand (Nacht.gesicht)
    if (e.untot && typ.endgegner && !this.verfaellt && typeof Nacht !== "undefined") { // verfallene Endgegner: dieselbe Zeichnung mit verfallenen Bildern
      this.verfaellt = true;
      try { Nacht.mitVerfall(() => this.gegner(ctx, e)); } finally { this.verfaellt = false; }
      return;
    }
    if (typ.statisch) { this.turmuhr(ctx, e, typ); return; } // Turmuhr (#76, #88): eigene Zeichnung mit Klappe
    if (e.typ === "funktionator") { this.funktionator(ctx, e, typ); return; } // Funktionator (#85): eigenes Bild mit acht Blickrichtungen (PR #91), sonst Code-Formen
    const m = this.merkerGegner[e.id] || (this.merkerGegner[e.id] = { x: e.x, y: e.y, weg: 0 });
    const strecke = Math.hypot(e.x - m.x, e.y - m.y);
    m.weg += strecke;
    m.lauf = strecke > 0.0005 ? 8 : Math.max(0, (m.lauf || 0) - 1); // läuft er? (kurzes Zögern zählt noch als Laufen)
    m.x = e.x;
    m.y = e.y;
    if ((e.blinken || 0) > (m.blinken || 0) && !(this.jetzt - m.treffer < this.TREFFER_DAUER && this.jetzt >= m.treffer)) m.treffer = this.jetzt; // eben getroffen (#89)
    m.blinken = e.blinken || 0;
    const nachtBild = (e.untot || typ.dunkel) && !typ.endgegner && typeof Nacht !== "undefined" ? Nacht.gegnerBild(e, typ, this.jetzt) : null; // #113
    const basis = nachtBild || typ.bild.split("/")[1];
    // Zustandsbild (Alarm des Endgegners, Anlauf, Sturm, kurz nach dem Wurf) hat Vorrang, sonst zwei Laufbilder im Wechsel; fehlt eins, gilt das Grundbild
    const phasenDaten = typ.phasen && typ.phasen[e.phase]; // Endgegner: Daten der aktuellen Phase (Tönung, Pulsieren)
    const laufBild = Math.floor(m.weg / this.SCHRITT_LAENGE) % 2 === 1 ? "-schritt" : null;
    let bildName;
    let hatPhasenBild = false; // die Phase steckt schon im Bild: keine Tönung nötig
    if (phasenDaten && (e.typ === "ballmaschine" || e.typ === "schulglocke")) {
      // Endgegner (#34): Bild je Phase und Blickrichtung zur nächsten lebenden Figur; fehlt es, gilt das Phasenbild ohne Richtung, dann das alte Bild
      const ziel = this.naechsteFigurFuer(e);
      const richtung = ziel ? Bilder.richtungVon(ziel.x - e.x, ziel.y - e.y) : null;
      const wahl = Bilder.ersterVorhandener(Bilder.bossKandidaten(e.typ, e.phase, richtung), (n) => Bilder.holen(n));
      if (wahl && wahl !== basis) { bildName = wahl; hatPhasenBild = true; } // nur das Grundbild: bisheriger Weg (Alarmbild und Tönung)
    }
    if (!bildName) {
      // Zustandsbild (Alarm des Endgegners, Anlauf, Sturm, kurz nach dem Wurf) hat Vorrang, sonst zwei Laufbilder im Wechsel; fehlt eins, gilt das Grundbild
      const spaetePhase = phasenDaten && e.phase !== Object.keys(typ.phasen)[0]; // ab der zweiten Phase das Bild mit Alarm
      const klecks = e.typ === "farbtopf" && (e.lachen || []).some((l) => l.vor > typ.lachenVorlauf - 12); // gerade eine Lache fallen gelassen
      const zustandsBild = spaetePhase ? "-alarm" : e.phase === "zielen" || e.phase === "strahl" ? "-anlauf" : e.phase === "stuermen" ? "-sturm" : e.phase === "wackeln" ? "-wackeln"
        : klecks ? "-klecks" : e.abklingzeit > (typ.abklingzeit || 0) - 12 && typ.abklingzeit ? "-schuss" : null;
      bildName = [zustandsBild && basis + zustandsBild, Bilder.laufBildName(basis, m.weg, this.SCHRITT_LAENGE), laufBild && basis + laufBild].filter(Boolean).find((n) => Bilder.holen(n)) || basis;
    }
    const ohneSchritt = bildName.replace(/-schritt$/, ""), hatFilm = typ.endgegner ? hatPhasenBild : ohneSchritt === basis || bildName === basis; // Zustandsbilder (Anlauf, Sturm, Wackeln) bleiben stehen: sie warnen
    const film = !hatFilm || e.liegt > 0 ? null : e.typ === "ballmaschine" ? this.ballmaschineBild(bildName) : this.film(ohneSchritt, typ.endgegner ? 0 : (e.id || 0) * 137, bildName);
    if (film) bildName = film;
    const p = this.bildschirm(e.x, e.y);
    const rx = typ.radius * this.KACHEL_B;
    const ry = typ.radius * this.KACHEL_H;
    // Kräftiger dunkler Schatten mit Rand: hebt jeden Gegner vom Boden ab, auch grün auf grün und blau auf blau (für alle gleich)
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.strokeStyle = "rgba(10,10,20,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const klein = e.klein ? 0.65 : 1; // kleine Hefte nach dem Teilen: kleiner gezeichnet, auch der Schatten
    ctx.ellipse(p.x, p.y, rx * 1.2 * klein, ry * 1.2 * klein, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (e.elite) this.eliteRing(ctx, p, rx, ry);
    ctx.save();
    const umriss = "drop-shadow(1px 0 0 #101018) drop-shadow(-1px 0 0 #101018) drop-shadow(0 1px 0 #101018) drop-shadow(0 -1px 0 #101018)";
    const puls = phasenDaten && phasenDaten.puls ? 1 + 0.3 * Math.abs(Math.sin(this.jetzt / 6)) : 1; // Finale: pulsiert
    const toenung = phasenDaten ? (hatPhasenBild ? "" : phasenDaten.toenung) + (puls > 1 ? "brightness(" + puls.toFixed(2) + ") " : "") : ""; // Tönung je Phase aus dem Datensatz
    const schutz = e.schutz > 0 ? "drop-shadow(0 0 6px #ffd84a) drop-shadow(0 0 14px #ffc400) brightness(1.25) " : ""; // Schutzpause: goldenes Leuchten
    const blinkt = e.blinken > 0 && Math.floor(e.blinken / 2) % 2 === 0;
    // Treffer: weiße Fläche. Beim Endgegner (Dauerbeschuss, er blinkt fast immer) nur heller mit weißem Umriss: die Phasenfarbe bleibt erkennbar.
    const umrissHell = "drop-shadow(1px 0 0 #fff) drop-shadow(-1px 0 0 #fff) drop-shadow(0 1px 0 #fff) drop-shadow(0 -1px 0 #fff)";
    // Verstärkt: kein Filter (Safari kennt ctx.filter nicht), der goldene Umriss und die Tönung kommen aus vorgerenderten Flächen (eliteFlaeche)
    const eliteBild = e.elite && Bilder.holen(bildName); // nur mit Bild kommt der Umriss aus vorgerenderten Flächen; ohne Bild blinkt die Form wie jeder Gegner
    ctx.filter = eliteBild ? "none" : blinkt ? (typ.endgegner ? schutz + toenung + "brightness(1.35) " + umrissHell : "brightness(0) invert(1) " + umriss) : schutz + toenung + umriss;
    const gr = (typ.bildGroesse || 32) * this.SKALIERUNG;
    if (klein !== 1) { ctx.translate(p.x, p.y); ctx.scale(klein, klein); ctx.translate(-p.x, -p.y); }
    const haltung = nachtBild || e.untot ? Nacht.haltung(e) : null; // #113: liegt am Boden oder steht gerade auf
    if (haltung) { ctx.translate(p.x, p.y); ctx.scale(haltung[0], haltung[1]); ctx.translate(-p.x, -p.y); }
    const quelle = Bilder.holen(bildName), sk = this.SKALIERUNG, fuss = p.y + this.FIGUR_FUSS * sk;
    const bx = p.x - (film ? quelle.width * sk : gr) / 2, by = fuss - (film ? (quelle.height - (quelle.unten || 0)) * sk : typ.dunkel && quelle ? quelle.height * sk : gr);
    if (quelle && klein === 1 && this.spiegelbilder) this.spiegelbilder.push({ bild: quelle, x: bx, y: by, b: film ? quelle.width * sk : gr, h: film ? quelle.height * sk : gr, fuss: p.y });
    if (quelle && !typ.endgegner && hatFilm && !(e.liegt > 0) && !typ.wurzelt && e.typ !== "lauerer") { // Federn beim Laufen, Atmen im Stand; der Basketball prellt
      const f = film && e.typ === "basketball" ? { hoch: Bewegung.prellen(this.zeitMs() + (e.id || 0) * 137), sx: 1, sy: 1 } : Bewegung.federn(m.weg, this.SCHRITT_LAENGE, this.jetzt + (e.id || 0) * 31, !m.lauf);
      ctx.translate(p.x, fuss - f.hoch * sk); ctx.scale(f.sx, f.sy); ctx.translate(-p.x, -fuss);
    }
    const einfach = !e.elite && quelle && klein === 1 && schutz === "" && toenung === "" && !(blinkt && typ.endgegner); // nur Umriss (dunkel) oder weiße Fläche (#73)
    if (e.elite && quelle) this.eliteZeichnen(ctx, bildName, quelle, bx, by, blinkt);
    else if (einfach && this.umrissZeichnen(ctx, bildName, quelle, blinkt ? "brightness(0) invert(1) " + umriss : umriss, blinkt, bx, by)) { /* aus dem Zwischenspeicher */ }
    else if (!this.bild(ctx, bildName, bx, by)) {
      if (typ.endgegner) this.platzhalterEndgegner(ctx, p, gr, phasenDaten ? phasenDaten.farbe : typ.farbe, e);
      else if (typ.platzhalter) this.platzhalter(ctx, typ, p, rx);
      else {
        ctx.fillStyle = typ.farbe;
        ctx.fillRect(p.x - rx, p.y - this.KOERPER_OBEN, rx * 2, this.KOERPER_H);
      }
    }
    if (e.elite && blinkt && !quelle) { // ohne Bild und ohne Filter (Safari): beim Treffer eine weiße Fläche über der Form
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - this.KOERPER_OBEN + this.KOERPER_H / 2, rx * 1.15, this.KOERPER_H / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.elite) this.krone(ctx, p.x, by + 2 * this.SKALIERUNG);
    if (film && e.typ === "beamer") { ctx.filter = "none"; this.lichtschein(ctx, "255,235,140", p.x + 6, by + 38, 26, 0.8); } // Schein der Linse
    ctx.restore();
    if (e.schutz > 0) this.schutzschild(ctx, e, p, typ);
    this.trefferBlitz(ctx, this.jetzt - m.treffer, p.x + ((m.treffer * 7) % 5 - 2) * gr / 16, p.y - gr * 0.45);
    const a = this.anlaufVon(e);
    if (a) this.warnzeichen(ctx, a.ticks, p, typ);
    else if ((e.phase === "zielen" && (e.zone || e.linien)) || e.phase === "wackeln" || e.phase === "warnen") this.warnzeichen(ctx, e.phaseTicks || 0, p, typ); // Beamer zielt, Basketball wackelt
    else if (e.bemerktTicks > 0) this.warnzeichen(ctx, e.bemerktTicks, p, typ); // hat die Figur eben bemerkt (#46)
  },

  // Ballmaschine: Gehäuse der Phase und Blickrichtung, dazu der Korb voller einzelner Bälle (Film "ballkorb") und der Ball im Rohr (Film "rohrball").
  // Der Korb sitzt je Blickrichtung etwas anders (KORB_VERSATZ, Bildpunkte). Liefert den Namen des gebauten Bilds oder null.
  KORB_VERSATZ: { rechts: -6, "unten-rechts": -4, unten: 0, "unten-links": 6, links: 8, "oben-links": 6, oben: 0, "oben-rechts": -4 },
  ROHR_ORT: { unten: [24, 48, 17, 17], "unten-rechts": [47, 49, 13, 17], "unten-links": [4, 49, 13, 17] },
  ballmaschineBild(name) {
    if (!Bilder.filmBild) return null;
    const grund = Bilder.holen(name), richtung = Object.keys(this.KORB_VERSATZ).filter((r) => name.endsWith("-" + r)).sort((a, b) => b.length - a.length)[0] || "unten";
    const nr = Bilder.filmNummer("ballkorb", this.zeitMs()), korb = Bilder.filmBild("ballkorb", nr, name), rohr = Bilder.filmBild("rohrball", nr % 16, name);
    if (!grund || !korb || !rohr) return null;
    const voll = "bau:" + name + "#" + nr, dx = this.KORB_VERSATZ[richtung], ort = this.ROHR_ORT[richtung];
    return Bilder.bauen(voll, (k) => {
      k.drawImage(Bilder.holen(korb), 10 + dx, 0);
      k.drawImage(grund, 0, 0, 12 + dx, 14, 0, 10, 12 + dx, 14); // links und rechts neben dem Korb (Griffe, Blitze)
      k.drawImage(grund, 50 + dx, 0, 14 - dx, 14, 50 + dx, 10, 14 - dx, 14);
      k.drawImage(grund, 0, 14, 64, 50, 0, 24, 64, 50);
      if (ort) k.drawImage(Bilder.holen(rohr), ...ort);
    }, 64, 74) && voll;
  },

  // Kurzer Blitz auf dem getroffenen Gegner (#89): drei Bilder; alter = Ticks seit dem Treffer.
  TREFFER_DAUER: 9,
  trefferBlitz(ctx, alter, x, y) {
    if (!(alter >= 0 && alter < this.TREFFER_DAUER)) return;
    const b = Bilder.holen((Bilder.filmBild && Bilder.filmBild("treffer", Math.floor(alter), "treffer-0")) || "treffer-" + Math.floor(alter / 3));
    if (!b) return;
    const gr = b.width * this.SKALIERUNG;
    ctx.drawImage(b, Math.round(x - gr / 2), Math.round(y - gr / 2), gr, gr);
  },

  // Umriss-Zwischenspeicher (#73): Gegnerbild samt Filter (dunkler Umriss bzw. weiße Fläche) je Bild, Blinken und dpr einmal in eine kleine Leinwand
  // gezeichnet (1 px Rand für den Umriss), danach nur kopiert. Höchstens UMRISS_MAX Einträge. Gibt false zurück, wenn nicht möglich (dann zeichnet der Aufrufer direkt).
  UMRISS_MAX: 180, // Filme brauchen je Bild einen Eintrag
  umrissZeichnen(ctx, name, quelle, filter, blinkt, x, y) {
    if (typeof document === "undefined" || !document.createElement) return false;
    const dpr = this.dpr || 1, s = this.SKALIERUNG;
    const schluessel = name + "|" + (blinkt ? "w" : "n") + "|" + dpr;
    if (!this.umrissCache) this.umrissCache = new Map();
    let c = this.umrissCache.get(schluessel);
    if (!c || c.quelle !== quelle) {
      try {
        const leinwand = document.createElement("canvas");
        leinwand.width = Math.round((quelle.width * s + 2) * dpr);
        leinwand.height = Math.round((quelle.height * s + 2) * dpr);
        const k = leinwand.getContext("2d");
        if (!k) return false;
        k.setTransform(dpr, 0, 0, dpr, 0, 0);
        k.imageSmoothingEnabled = false;
        k.filter = filter;
        k.drawImage(quelle, 1, 1, quelle.width * s, quelle.height * s);
        c = { leinwand, quelle };
      } catch (fehler) { return false; }
      this.umrissCache.delete(schluessel);
      this.umrissCache.set(schluessel, c);
      if (this.umrissCache.size > this.UMRISS_MAX) this.umrissCache.delete(this.umrissCache.keys().next().value); // ältester fliegt raus
    }
    const f = ctx.filter;
    ctx.filter = "none";
    ctx.drawImage(c.leinwand, Math.round(x) - 1, Math.round(y) - 1, quelle.width * s + 2, quelle.height * s + 2);
    ctx.filter = f;
    return true;
  },

  // Platzhalter der neuen Gegner (bis es Bilder gibt): Form und Farbe aus typ.platzhalter / typ.farbe, dazu ein Buchstabe.
  //   "kasten" (Beamer): flacher Kasten mit Linse; "kugel" (Basketball): Ball mit Naht; "topf" (Farbtopf): Topf mit Farbrand.
  platzhalter(ctx, typ, p, rx) {
    const form = typ.platzhalter.form;
    const mitte = p.y - this.KOERPER_OBEN + this.KOERPER_H / 2;
    const rand = "#101018";
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rand;
    ctx.fillStyle = typ.farbe;
    if (form === "zahnrad") { // Zahnrad der Turmuhr (#76): zwölf Zähne, dreht sich, Loch in der Mitte
      const R = rx * 1.3, w = this.jetzt / 7;
      ctx.beginPath();
      for (let k = 0; k < 24; k++) {
        const a = w + (k / 24) * Math.PI * 2, r = k % 2 === 0 ? R : R * 0.74;
        const x = p.x + Math.cos(a) * r, y = mitte + Math.sin(a) * r * 0.9;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        const b = w + ((k + 0.5) / 24) * Math.PI * 2;
        ctx.lineTo(p.x + Math.cos(b) * r, mitte + Math.sin(b) * r * 0.9);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3a3f4c";
      ctx.beginPath();
      ctx.arc(p.x, mitte, R * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (form === "kugel") {
      ctx.beginPath();
      ctx.arc(p.x, mitte, rx * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - rx * 1.15, mitte);
      ctx.lineTo(p.x + rx * 1.15, mitte);
      ctx.moveTo(p.x, mitte - rx * 1.15);
      ctx.lineTo(p.x, mitte + rx * 1.15);
      ctx.stroke();
    } else if (form === "topf") {
      ctx.beginPath();
      ctx.moveTo(p.x - rx, mitte - 12);
      ctx.lineTo(p.x + rx, mitte - 12);
      ctx.lineTo(p.x + rx * 0.8, mitte + 16);
      ctx.lineTo(p.x - rx * 0.8, mitte + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff5aa0"; // Farbe im Topf
      ctx.fillRect(p.x - rx + 2, mitte - 14, rx * 2 - 4, 7);
      ctx.fillStyle = "#ffd84a"; // Tropfen
      ctx.fillRect(p.x + rx * 0.35, mitte - 7, 5, 11);
    } else if (form === "blatt") { // Notenblatt: helles Blatt mit Notenlinien und einer Note
      ctx.fillRect(p.x - rx * 1.1, mitte - 16, rx * 2.2, 32);
      ctx.strokeRect(p.x - rx * 1.1, mitte - 16, rx * 2.2, 32);
      ctx.strokeStyle = "#555";
      ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(p.x - rx * 0.9, mitte - 9 + k * 5); ctx.lineTo(p.x + rx * 0.9, mitte - 9 + k * 5); ctx.stroke(); }
      ctx.fillStyle = "#202030";
      ctx.beginPath(); ctx.ellipse(p.x - 3, mitte + 6, 4, 3, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(p.x, mitte - 8, 2, 14);
    } else if (form === "glas") { // Reagenzglas: hohes Glas mit grüner Flüssigkeit und Korken
      ctx.fillStyle = "rgba(220, 240, 255, 0.85)";
      ctx.fillRect(p.x - rx * 0.55, mitte - 17, rx * 1.1, 34);
      ctx.strokeRect(p.x - rx * 0.55, mitte - 17, rx * 1.1, 34);
      ctx.fillStyle = typ.farbe;
      ctx.fillRect(p.x - rx * 0.55 + 1, mitte - 2, rx * 1.1 - 2, 18);
      ctx.fillStyle = "#a8743a";
      ctx.fillRect(p.x - rx * 0.6, mitte - 21, rx * 1.2, 6);
    } else if (form === "stapel") { // Bücherstapel: drei schiefe Bücher übereinander
      const farben = ["#8a5a35", "#3a6ea5", "#a83a3a"];
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = farben[k];
        ctx.fillRect(p.x - rx * (1.2 - k * 0.1) + k * 3, mitte + 8 - k * 11, rx * 2.4 - k * 6, 10);
        ctx.strokeRect(p.x - rx * (1.2 - k * 0.1) + k * 3, mitte + 8 - k * 11, rx * 2.4 - k * 6, 10);
      }
    } else if (form === "plus" || form === "geteilt") { // Helfer des Funktionators (#97): großes Rechenzeichen mit Augen, wackelt beim Laufen
      const w = Math.sin(this.jetzt / 5) * 0.12, R = rx * 1.25;
      ctx.translate(p.x, mitte);
      ctx.rotate(w);
      ctx.fillStyle = typ.farbe;
      ctx.lineWidth = 3;
      if (form === "plus") {
        ctx.beginPath();
        ctx.rect(-R, -R * 0.33, 2 * R, R * 0.66);
        ctx.rect(-R * 0.33, -R, R * 0.66, 2 * R);
        ctx.fill("nonzero");
        ctx.beginPath();
        ctx.moveTo(-R * 0.33, -R); ctx.lineTo(R * 0.33, -R); ctx.lineTo(R * 0.33, -R * 0.33); ctx.lineTo(R, -R * 0.33); ctx.lineTo(R, R * 0.33); ctx.lineTo(R * 0.33, R * 0.33);
        ctx.lineTo(R * 0.33, R); ctx.lineTo(-R * 0.33, R); ctx.lineTo(-R * 0.33, R * 0.33); ctx.lineTo(-R, R * 0.33); ctx.lineTo(-R, -R * 0.33); ctx.lineTo(-R * 0.33, -R * 0.33); ctx.closePath();
        ctx.stroke();
      } else {
        ctx.fillRect(-R, -R * 0.2, 2 * R, R * 0.4);
        ctx.strokeRect(-R, -R * 0.2, 2 * R, R * 0.4);
        for (const dy of [-R * 0.72, R * 0.72]) { ctx.beginPath(); ctx.arc(0, dy, R * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      }
      for (const dx of [-R * 0.38, R * 0.38]) { // Augen auf dem Querbalken
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(dx, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#101018";
        ctx.beginPath(); ctx.arc(dx + 1, 0.5, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (form === "kern") { // leuchtender Kern (#97): pulsierender Lichtball mit Strahlen; nach einem gezählten Treffer kurz weiß
      const puls = 1 + 0.18 * Math.sin(this.jetzt / 4), R = rx * 1.2 * puls;
      const glanz = ctx.createRadialGradient(p.x, mitte, 2, p.x, mitte, R * 2.4);
      glanz.addColorStop(0, "rgba(255,255,220,0.95)");
      glanz.addColorStop(0.35, "rgba(255,225,90,0.7)");
      glanz.addColorStop(1, "rgba(255,200,40,0)");
      ctx.fillStyle = glanz;
      ctx.beginPath(); ctx.arc(p.x, mitte, R * 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,240,150,0.9)";
      ctx.lineWidth = 2;
      for (let k = 0; k < 8; k++) {
        const a = this.jetzt / 20 + (k * Math.PI) / 4;
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * R * 1.2, mitte + Math.sin(a) * R * 1.2); ctx.lineTo(p.x + Math.cos(a) * R * 2, mitte + Math.sin(a) * R * 2); ctx.stroke();
      }
      ctx.fillStyle = "#fff6c0";
      ctx.strokeStyle = "#b08a10";
      ctx.beginPath(); ctx.arc(p.x, mitte, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else { // kasten
      ctx.fillRect(p.x - rx * 1.3, mitte - 14, rx * 2.6, 30);
      ctx.strokeRect(p.x - rx * 1.3, mitte - 14, rx * 2.6, 30);
      ctx.fillStyle = "#fffbe0"; // Linse
      ctx.beginPath();
      ctx.arc(p.x + rx * 0.6, mitte + 1, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#101018";
    ctx.font = Rahmen.schrift(20);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (form !== "plus" && form !== "geteilt") ctx.fillText(typ.platzhalter.buchstabe, p.x - (form === "kasten" ? rx * 0.5 : 0), mitte + (form === "topf" ? 6 : 1));
    ctx.restore();
  },

  // Gefahrenflächen auf dem Boden (halbtransparente Ellipsen in Bodenperspektive):
  //   Beamer: Lichtkegel (zone) beim Zielen blinkend und sich füllend, beim Strahl hell und voll;
  //   Farbtopf: Lachen; im Vorlauf nur der gestrichelte Rand, danach gefüllt in der Farbe des Topfs;
  //   Basketball: beim Wackeln ein Pfeil in die gemerkte Richtung.
  gefahrflaechen(ctx, e) {
    const typ = Kern.GEGNERTYPEN[e.typ];
    if (typ.statisch) this.turmuhrBoden(ctx, e, typ);
    if (e.typ === "funktionator") this.funktionatorBoden(ctx, e); // #85: Koordinatensystem, Warnlinie, Laser
    if (e.typ === "beamer" && e.zone && (e.phase === "zielen" || e.phase === "strahl")) {
      const strahl = e.phase === "strahl";
      const fuell = strahl ? 1 : 1 - Math.min(1, (e.phaseTicks || 0) / typ.vorlauf); // Kegel füllt sich bis zum Strahl
      const blinkt = Math.floor((e.phaseTicks || 0) / 5) % 2 === 0;
      this.flaeche(ctx, e.zone, typ.zoneRadius, strahl ? "rgba(255, 250, 200, 0.85)" : "rgba(255, 220, 80, " + (0.12 + 0.3 * fuell).toFixed(2) + ")",
        strahl ? "rgba(255, 255, 255, 0.95)" : blinkt ? "rgba(255, 70, 70, 0.9)" : "rgba(255, 210, 60, 0.8)", false);
      this.schraffiereKreis(ctx, e.zone, typ.zoneRadius);
    }
    if (e.typ === "farbtopf" && e.lachen) {
      for (const l of e.lachen) {
        const q = this.bildschirm(l.x, l.y), gr = 32 * this.SKALIERUNG;
        if (l.vor > 0) { // Vorlauf: Ausrufezeichen im Kreis (#89), der gestrichelte Rand zeigt die genaue Größe
          this.flaeche(ctx, l, typ.lachenRadius, "rgba(255, 90, 160, 0.08)", "rgba(255, 90, 160, 0.9)", true);
          this.bild(ctx, "farblache-0", q.x - gr / 2, q.y - gr / 2);
        } else if (Bilder.holen("farblache-1")) { // Lache als Bild; der gelbe Rand zeigt, wie weit sie wirkt, am Ende blinkt sie
          ctx.save();
          if (l.rest < 40 && Math.floor(l.rest / 4) % 2 === 0) ctx.globalAlpha = 0.45;
          this.flaeche(ctx, l, typ.lachenRadius, "rgba(168, 90, 190, 0.45)", "rgba(255, 216, 74, 0.9)", false);
          this.bild(ctx, "farblache-1", q.x - gr / 2, q.y - gr / 2);
          ctx.restore();
        } else this.flaeche(ctx, l, typ.lachenRadius, l.rest < 40 && Math.floor(l.rest / 4) % 2 === 0 ? "rgba(255, 90, 160, 0.3)" : "rgba(255, 90, 160, 0.6)", "rgba(255, 216, 74, 0.9)", false);
        this.schraffiereKreis(ctx, l, typ.lachenRadius);
      }
    }
    if (e.typ === "buecherstapel" && e.linien && (e.phase === "zielen" || e.phase === "kippen")) this.kippLinien(ctx, e, typ);
    if (e.typ === "reagenzglas" && e.phase === "warnen") { // Warnring: so groß wird die Pfütze, blinkt bis zum Platzen
      this.flaeche(ctx, e, typ.pfuetzeRadius, "rgba(150, 255, 90, " + (0.05 + 0.2 * (1 - (e.phaseTicks || 0) / typ.warnDauer)).toFixed(2) + ")",
        Math.floor((e.phaseTicks || 0) / 4) % 2 === 0 ? "rgba(255, 70, 70, 0.9)" : "rgba(230, 255, 120, 0.9)", true);
      this.schraffiereKreis(ctx, e, typ.pfuetzeRadius);
    }
    if (e.typ === "basketball" && e.phase === "wackeln" && e.richtung) {
      const a = this.bildschirm(e.x, e.y);
      const b = this.bildschirm(e.x + e.richtung.x * 2.2, e.y + e.richtung.y * 2.2);
      const winkel = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save();
      ctx.strokeStyle = Math.floor((e.phaseTicks || 0) / 5) % 2 === 0 ? "rgba(255, 70, 70, 0.9)" : "rgba(255, 190, 60, 0.9)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.moveTo(b.x - Math.cos(winkel - 0.5) * 16, b.y - Math.sin(winkel - 0.5) * 16);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(winkel + 0.5) * 16, b.y - Math.sin(winkel + 0.5) * 16);
      ctx.stroke();
      ctx.restore();
    }
  },

  // Pfütze (#75): im Vorlauf nur der gestrichelte Rand, dann gefüllt (grünlich, mit Blasen); die letzte Sekunde blinkt sie.
  pfuetze(ctx, pf) {
    if (pf.art && typeof Nacht !== "undefined" && Nacht.pfuetze(this, ctx, pf)) return; // #113
    const mitte = this.bildschirm(pf.x, pf.y), blinkt = pf.vor <= 0 && pf.rest < 60 && Math.floor(pf.rest / 4) % 2 === 0;
    if (this.flaechenBild(ctx, pf.vor > 0 ? "pfuetze-0" : "pfuetze-1", mitte, pf.radius * this.KACHEL_B, pf.radius * this.KACHEL_H, blinkt ? 0.45 : 1)) return; // PR #91
    if (pf.vor > 0) { this.flaeche(ctx, pf, pf.radius, "rgba(150, 255, 90, 0.08)", "rgba(200, 255, 90, 0.9)", true); return; }
    this.flaeche(ctx, pf, pf.radius, pf.rest < 60 && Math.floor(pf.rest / 4) % 2 === 0 ? "rgba(150, 255, 90, 0.25)" : "rgba(120, 230, 70, 0.55)", "rgba(230, 255, 120, 0.9)", false);
    const p = this.bildschirm(pf.x, pf.y);
    ctx.save();
    ctx.fillStyle = "rgba(235, 255, 190, 0.8)";
    for (let k = 0; k < 4; k++) { // Blasen, die langsam aufsteigen
      const a = k * 1.7 + 0.5, h = ((this.jetzt * 0.5 + k * 9) % 18);
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * pf.radius * this.KACHEL_B * 0.5, p.y + Math.sin(a) * pf.radius * this.KACHEL_H * 0.5 - h, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  // Schatten und Fall des Bücherstapels (#75): eine Linie (Breite 2 * kippRadius) vom Stapel zum Ende; im Vorlauf blinkt der dunkle Schatten und füllt sich, beim Kippen leuchtet er rot.
  kippLinien(ctx, e, typ) {
    const kippt = e.phase === "kippen";
    const fuell = kippt ? 1 : 1 - Math.min(1, (e.phaseTicks || 0) / typ.vorlauf);
    const blinkt = Math.floor((e.phaseTicks || 0) / 5) % 2 === 0;
    ctx.save();
    ctx.lineCap = "round";
    for (const l of e.linien) {
      const a = this.bildschirm(l.x, l.y), b = this.bildschirm(l.ex, l.ey);
      ctx.strokeStyle = kippt ? "rgba(255, 60, 60, 0.75)" : "rgba(20, 10, 30, " + (0.25 + 0.3 * fuell).toFixed(2) + ")";
      ctx.lineWidth = typ.kippRadius * 2 * this.KACHEL_H;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (this.mitMuster()) { ctx.strokeStyle = this.gefahrMuster(ctx); ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = kippt ? "rgba(255, 230, 200, 0.95)" : blinkt ? "rgba(255, 70, 70, 0.9)" : "rgba(255, 210, 60, 0.8)";
      ctx.lineWidth = 3;
      ctx.setLineDash(kippt ? [] : [10, 8]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  },

  // Eine Fläche (Kreis im Spiel, Ellipse auf dem Bildschirm) um den Spielpunkt "ort" mit Radius r Kacheln.
  flaeche(ctx, ort, r, fuellung, rand, gestrichelt) {
    const p = this.bildschirm(ort.x, ort.y), rx = r * this.KACHEL_B, ry = r * this.KACHEL_H;
    ctx.save();
    ctx.fillStyle = fuellung;
    this.pixelOval(ctx, p.x, p.y, rx, ry);
    ctx.fill();
    ctx.fillStyle = rand;
    if (gestrichelt) this.pixelRing(ctx, p.x, p.y, rx, ry);
    else { this.pixelOval(ctx, p.x, p.y, rx + 1, ry + 1); this.pixelOval(ctx, p.x, p.y, rx - 3, ry - 3, true); }
    ctx.fill("evenodd");
    ctx.restore();
  },

  // === Formen in Bildpunkten (#116): Pfade nur aus Rechtecken im Raster der Grafik (SKALIERUNG), damit Flächen, Ringe und Strahlen zur Pixelgrafik passen ===
  // Gefüllte Ellipse als Pfad (Zeile für Zeile); weiter: an den vorhandenen Pfad anhängen (mit fill("evenodd") wird daraus ein Ring).
  pixelOval(ctx, x, y, rx, ry, weiter) {
    const s = this.SKALIERUNG, mx = Math.round(x / s) * s, my = Math.round(y / s) * s;
    if (!weiter) ctx.beginPath();
    if (rx <= 0 || ry <= 0) return;
    for (let j = -Math.ceil(ry / s); j < Math.ceil(ry / s); j++) {
      const v = ((j + 0.5) * s) / ry, h = v * v < 1 ? Math.round((rx * Math.sqrt(1 - v * v)) / s) * s : 0;
      if (h > 0) ctx.rect(mx - h, my + j * s, 2 * h, s);
    }
  },
  // Gestrichelter Ring als Pfad: Klötzchen auf dem Rand der Ellipse, vier gesetzt, drei frei.
  pixelRing(ctx, x, y, rx, ry) {
    const s = this.SKALIERUNG, n = Math.max(3, Math.round((Math.PI * (rx + ry)) / (2 * s * 7))) * 7; // Vielfaches von sieben: das Muster schließt sich
    ctx.beginPath();
    for (let k = 0; k < n; k++) {
      if (k % 7 > 3) continue;
      const a = (k / n) * Math.PI * 2;
      ctx.rect(Math.round((x + Math.cos(a) * rx) / s) * s - s, Math.round((y + Math.sin(a) * ry) / s) * s - s, 2 * s, 2 * s);
    }
  },
  // Linie entlang der Streckenzüge [[{ x, y }, ...], ...] (Bildschirm) als Pfad aus Klötzchen der Größe breite; luecke: [Strich, Pause] in Pixeln, versatz: läuft mit der Zeit.
  pixelZug(ctx, zuege, breite, luecke, versatz = 0) {
    const s = this.SKALIERUNG, b = Math.max(s, Math.round(breite / s) * s), schritt = Math.max(s, Math.min(8, b / 2));
    ctx.beginPath();
    for (const zug of zuege) {
      let weg = 0, naechster = 0, ax = NaN, ay = NaN;
      for (let k = 1; k < zug.length; k++) {
        const p = zug[k - 1], q = zug[k], l = Math.hypot(q.x - p.x, q.y - p.y);
        for (; naechster <= weg + l; naechster += schritt) {
          if (luecke && (((naechster + versatz) % (luecke[0] + luecke[1])) + luecke[0] + luecke[1]) % (luecke[0] + luecke[1]) >= luecke[0]) continue;
          const t = l > 0 ? (naechster - weg) / l : 0, x = Math.round((p.x + (q.x - p.x) * t - b / 2) / s) * s, y = Math.round((p.y + (q.y - p.y) * t - b / 2) / s) * s;
          if (x === ax && y === ay) continue;
          ctx.rect(x, y, b, b);
          ax = x; ay = y;
        }
        weg += l;
      }
    }
  },
  // Gerader Balken von a nach b als Pfad, breite in Pixeln; luecke: [Strich, Pause] in Pixeln; versatz: so weit quer zur Linie verschoben.
  pixelBalken(ctx, a, b, breite, luecke, versatz = 0) {
    const s = this.SKALIERUNG, dx = b.x - a.x, dy = b.y - a.y, lang = Math.hypot(dx, dy), flach = Math.abs(dx) >= Math.abs(dy);
    ctx.beginPath();
    if (lang < 1) return;
    const vx = (-dy / lang) * versatz, vy = (dx / lang) * versatz;
    const [von, bis, quer, steigung] = flach ? [a.x + vx, b.x + vx, a.y + vy, dy / dx] : [a.y + vy, b.y + vy, a.x + vx, dx / dy];
    const anteil = Math.abs(flach ? dx : dy) / lang, dick = Math.max(s, Math.round(breite / anteil / s) * s); // schräg geschnitten ist der Balken höher als breit
    const start = Math.round(Math.min(von, bis) / s) * s, ende = Math.round(Math.max(von, bis) / s) * s;
    for (let t = start; t < ende; t += s) {
      if (luecke && (Math.abs(t - von) / anteil) % (luecke[0] + luecke[1]) >= luecke[0]) continue;
      const q = Math.round((quer + (t + s / 2 - von) * steigung - dick / 2) / s) * s;
      if (flach) ctx.rect(t, q, s, dick); else ctx.rect(q, t, dick, s);
    }
  },

  // Verstärkte Gegner (#32): roter Ring am Boden, goldener Umriss, rötliche Tönung und eine Krone. Alles ohne ctx.filter: Umriss und Tönung
  // sind je Bild einmal vorgerenderte Flächen (wie getoent), der Umriss entsteht durch die goldene Fläche in acht Richtungen hinter dem Bild.
  eliteFlaeche(name, b, farbe, alpha, nurUmriss) {
    const schluessel = name + "|elite|" + farbe + "|" + alpha + (nurUmriss ? "|u" : "");
    if (!this.eliteCache) this.eliteCache = {};
    let c = this.eliteCache[schluessel];
    if (!c || c.quelle !== b) {
      const leinwand = document.createElement("canvas");
      leinwand.width = b.width;
      leinwand.height = b.height;
      const k = leinwand.getContext("2d");
      k.drawImage(b, 0, 0);
      k.globalCompositeOperation = nurUmriss ? "source-in" : "source-atop"; // source-in: nur die Form in einer Farbe; source-atop: Farbe über dem Bild
      k.globalAlpha = alpha;
      k.fillStyle = farbe;
      k.fillRect(0, 0, b.width, b.height);
      c = this.eliteCache[schluessel] = { bild: leinwand, quelle: b };
    }
    return c.bild;
  },
  eliteZeichnen(ctx, name, b, x, y, blinkt) {
    const s = this.SKALIERUNG;
    const umriss = this.eliteFlaeche(name, b, blinkt ? "#ffffff" : "#ffd23a", 1, true);
    const d = 2;
    for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, -d], [-d, d], [d, d]]) ctx.drawImage(umriss, Math.round(x) + dx, Math.round(y) + dy, b.width * s, b.height * s);
    ctx.drawImage(blinkt ? umriss : this.eliteFlaeche(name, b, "#ff2a2a", 0.4, false), Math.round(x), Math.round(y), b.width * s, b.height * s);
  },
  // Pulsierender roter Ring um den Fuß des Gegners
  eliteRing(ctx, p, rx, ry) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,60,40," + (0.65 + 0.3 * Math.abs(Math.sin(this.jetzt / 8))).toFixed(2) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 1.5, ry * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },
  // Kleine goldene Krone mit dunklem Rand über dem Kopf (Mitte x, Oberkante y); aus Rechtecken, 14 mal 8 Bildpunkte
  krone(ctx, x, y) {
    const s = this.SKALIERUNG;
    if (this.bild(ctx, "krone", x - 8 * s, y - 11 * s)) return; // Bild 16×16 (#89)
    const links = Math.round(x - 7 * s), oben = Math.round(y - 9 * s);
    const flaeche = (farbe, px, py, w, h) => { ctx.fillStyle = farbe; ctx.fillRect(links + px * s, oben + py * s, w * s, h * s); };
    flaeche("#3a2400", -1, 0, 16, 10); // Rand
    flaeche("#ffd23a", 0, 4, 14, 5); // Reif
    for (const px of [0, 5, 10]) flaeche("#ffd23a", px, 1, 4, 4); // drei Zacken
    flaeche("#ff2a2a", 6, 5, 2, 2); // Edelstein
    flaeche("#fff1a8", 1, 5, 2, 1);
  },

  // === Turmuhr (#76, #88): Endgegner von Schule 3. Bild je Phase und Zeigerstellung (Bilder.uhrBildName); fehlt es, zeichnet turmuhrForm die Uhr aus Code-Formen ===
  // Große Uhr mit Rahmen in der oberen Wand. Klappe zu (e.schutz > 0): zwei Stahlplatten mit Nieten und Schloss decken das Ziffernblatt, kein Treffer wirkt.
  // Klappe offen: freies Ziffernblatt mit Augen, ein goldener Ring pulsiert (hier trifft man). Die Platten gleiten in 10 Ticks auf und zu.
  turmuhr(ctx, e, typ) {
    const p = this.bildschirm(e.x, e.y);
    const cx = Math.round(p.x), cy = Math.round(p.y) + 2; // Mitte etwas unter dem Rand des Raums: die ganze Uhr bleibt sichtbar
    const phase = typ.phasen[e.phase] || typ.phasen[Object.keys(typ.phasen)[0]];
    const offen = !(e.schutz > 0);
    const rest = e.stufeTicks === undefined ? 0 : e.stufeTicks;
    const auf = offen ? Math.max(0, Math.min(1, (phase.offen - rest) / 10, rest / 10)) : 0; // 0 zu, 1 ganz offen
    const blinkt = e.blinken > 0 && Math.floor(e.blinken / 2) % 2 === 0;
    const haende = (e.angriff && e.angriff.haende) || []; // die Zeiger zeigen dorthin, wohin der Strahl zeigt
    const bildName = Bilder.uhrBildName(e.phase, haende[0] ? haende[0].a : null, this.jetzt), bild = Bilder.holen(bildName) || Bilder.holen("turmuhr");
    const R = bild ? 54 : 62; // Radius des Ziffernblatts, das die Klappe deckt
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#101018";
    ctx.fillStyle = "rgba(0,0,0,0.45)"; // Schatten unter der Uhr
    for (const n of Bilder.UHR_TEILE) Bilder.holen(n); // jetzt anfragen: beim ersten Schlag sind sie da
    this.pixelOval(ctx, cx, cy + (bild ? 88 : R + 10), bild ? 88 : R * 0.9, 10);
    ctx.fill();
    if (bild) {
      const sk = this.SKALIERUNG;
      const werk = this.film("turmuhr-" + e.phase, 0, bildName); // Zahnräder und Pendel laufen (Bildzeilen ab 54, außerhalb des Zifferblatts); Zifferblatt und Zeiger bleiben, wie sie sind
      const ohne = werk && Bilder.bauen("bau:" + bildName + "#", (k) => {
        k.drawImage(bild, 0, 0, 96, 54, 0, 0, 96, 54);
        for (let y = 54; y < 80; y++) { const h = Math.floor(Math.sqrt(Math.max(0, 33.5 * 33.5 - (y - 46.5) * (y - 46.5)))); if (h) k.drawImage(bild, 48 - h, y, 2 * h, 1, 48 - h, y, 2 * h, 1); }
      }, 96, 96);
      ctx.drawImage(ohne || bild, cx - 48 * sk, cy - 49 * sk, bild.width * sk, bild.height * sk); // die Mitte des Ziffernblatts liegt im Bild bei (48, 49)
      if (ohne) { const w = Bilder.holen(werk); ctx.drawImage(w, cx - 48 * sk, cy + 5 * sk, w.width * sk, w.height * sk); }
      if (blinkt) { ctx.fillStyle = "rgba(255,255,255,0.45)"; this.pixelOval(ctx, cx, cy, R + 12, R + 12); ctx.fill(); } // Treffer: weißer Schein (ohne Filter, für Safari)
    } else this.turmuhrForm(ctx, e, typ, phase, cx, cy, R, haende, blinkt);
    if (offen && auf > 0) { // offen: goldener Ring pulsiert
      ctx.globalAlpha = auf * (0.55 + 0.45 * Math.abs(Math.sin(this.jetzt / 7)));
      const ring = Bilder.holen("uhr-ring");
      if (ring) ctx.drawImage(ring, cx - 80, cy - 80, 160, 160);
      else { ctx.fillStyle = "#ffe45a"; this.pixelOval(ctx, cx, cy, R + 22, R + 22); this.pixelOval(ctx, cx, cy, R + 14, R + 14, true); ctx.fill("evenodd"); }
      ctx.globalAlpha = 1;
    }
    const zu = 1 - auf; // Klappe: zwei Halbplatten, beim Öffnen rutschen sie nach links und rechts hinaus
    if (zu > 0.02) this.turmuhrKlappe(ctx, cx, cy, R, zu, blinkt);
    if (bild) { // das große Bild verdeckt den Boden vor der Uhr: Schatten und Zeiger dort noch einmal darüber, sonst sähe man am Fuß der Uhr die Gefahr nicht
      ctx.beginPath();
      ctx.rect(cx - 96, cy - 98, 192, 192);
      ctx.clip();
      for (const b of e.glocken || []) this.uhrGlocke(ctx, b, typ);
      for (const h of haende) this.zeigerStrahl(ctx, e, h, typ, R + 26);
    }
    ctx.restore();
  },

  // Der Zeiger geht durch Innenwände (Raumformen, #81) und wäre dort verdeckt: halb durchsichtig noch einmal auf die Wände gezeichnet, damit man ihn auch in einer Nische kommen sieht.
  uhrUeberWand(ctx, e, raum) {
    const typ = Kern.GEGNERTYPEN[e.typ], haende = (e.angriff && e.angriff.haende) || [];
    if (haende.length === 0) return;
    ctx.save();
    ctx.beginPath();
    let waende = 0;
    for (let j = 1; j < raum.hoehe - 1; j++) for (let i = 1; i < raum.breite - 1; i++) {
      if (raum.kacheln[j][i] !== "#") continue;
      const p = this.bildschirm(i, j);
      ctx.rect(p.x, p.y - this.WAND_H, this.KACHEL_B, this.KACHEL_H + this.WAND_H);
      waende++;
    }
    if (waende > 0) {
      ctx.clip();
      ctx.globalAlpha = 0.6;
      for (const h of haende) this.zeigerStrahl(ctx, e, h, typ, 100);
    }
    ctx.restore();
  },

  // Die Klappe vor dem Ziffernblatt: zwei stählerne Halbplatten mit Schloss (#116); zu: 1 ganz geschlossen bis 0 offen. Beim Öffnen verschwinden sie links und rechts hinter dem Rahmen.
  turmuhrKlappe(ctx, cx, cy, R, zu, blinkt) {
    const dx = Math.round(((1 - zu) * 56) / 2) * 2, b = Bilder.holen("uhr-klappe");
    ctx.save();
    this.pixelOval(ctx, cx, cy, R + 2, R + 2);
    ctx.clip();
    if (b) {
      ctx.drawImage(b, 0, 0, 28, 56, cx - 56 - dx, cy - 56, 56, 112);
      ctx.drawImage(b, 28, 0, 28, 56, cx + dx, cy - 56, 56, 112);
    } else {
      ctx.fillStyle = "#30447a";
      ctx.fillRect(cx - 56 - dx, cy - 56, 56, 112);
      ctx.fillRect(cx + dx, cy - 56, 56, 112);
      ctx.fillStyle = "#ffca43"; // Querbalken
      ctx.fillRect(cx - 56 - dx, cy - 8, 56, 16);
      ctx.fillRect(cx + dx, cy - 8, 56, 16);
    }
    if (blinkt) {
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fillRect(cx - 56 - dx, cy - 56, 56, 112);
      ctx.fillRect(cx + dx, cy - 56, 56, 112);
    }
    ctx.restore();
  },

  // Die Uhr aus Code-Formen (ohne Bild): Mauerwerk, Rahmen in der Farbe der Phase, Ziffernblatt, Zeiger und rote Mitte.
  turmuhrForm(ctx, e, typ, phase, cx, cy, R, haende, blinkt) {
    ctx.fillStyle = "#6b4e12"; // Mauerwerk-Rahmen
    ctx.fillRect(cx - R - 18, cy - R - 14, 2 * R + 36, 2 * R * 0.72);
    ctx.strokeRect(cx - R - 18, cy - R - 14, 2 * R + 36, 2 * R * 0.72);
    ctx.fillStyle = phase.farbe; // Rahmen der Uhr in der Farbe der Phase
    ctx.beginPath();
    ctx.arc(cx, cy, R + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = blinkt ? "#ffffff" : "#fff6d6"; // Ziffernblatt
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = "#3a2400";
    for (let k = 0; k < 12; k++) { // Striche der Stunden
      const a = (k / 12) * Math.PI * 2, lang = k % 3 === 0;
      ctx.lineWidth = lang ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * (R - 10), cy - Math.cos(a) * (R - 10));
      ctx.lineTo(cx + Math.sin(a) * (R - (lang ? 24 : 18)), cy - Math.cos(a) * (R - (lang ? 24 : 18)));
      ctx.stroke();
    }
    const zeiger = (a, laenge, breite) => { ctx.lineWidth = breite; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * laenge, cy + Math.sin(a) * laenge); ctx.stroke(); };
    ctx.strokeStyle = "#101018";
    zeiger(haende[0] ? haende[0].a : -Math.PI / 2, R - 14, 7); // ohne Strahl auf zwölf und sechs
    if (haende[1] || e.phase !== Object.keys(typ.phasen)[0]) zeiger(haende[1] ? haende[1].a : Math.PI / 2, R * 0.55, 9); // zweiter Zeiger ab Phase 2
    ctx.fillStyle = "#c0392b"; // Mitte: die Schwachstelle
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#101018";
    ctx.stroke();
  },

  // Gefahren der Turmuhr auf dem Boden: Schatten der Glocken (wächst, rot blinkend kurz vor dem Schlag, dann Schlag mit Ring), Warnlinie (mit Pfeilen in
  // Drehrichtung) und Strahl der Zeiger, Pfeile vor einem Stundenschlag, Warnung an der Seitentür vor einem Zahnrad. Alles liegt unter den Figuren.
  turmuhrBoden(ctx, e, typ) {
    for (const b of e.glocken || []) this.uhrGlocke(ctx, b, typ);
    for (const t of e.tuer || []) { // Seitentür: roter Schein und Kreis am Ort des Zahnrads
      const raum = this.raumJetzt;
      const x = t.seite === "W" ? 1.5 : (raum ? raum.breite : 20) - 1.5, y = (raum ? raum.hoehe : 12) / 2 + 0.5;
      const wand = this.bildschirm(t.seite === "W" ? 0.5 : (raum ? raum.breite : 20) - 0.5, y);
      ctx.save();
      ctx.fillStyle = Math.floor(t.ticks / 4) % 2 === 0 ? "rgba(255,70,70,0.7)" : "rgba(255,200,60,0.7)";
      ctx.fillRect(wand.x - this.KACHEL_B / 2, wand.y - this.KACHEL_H, this.KACHEL_B, this.KACHEL_H * 1.6);
      ctx.restore();
      this.helferKreis(ctx, { x, y }, t.ticks, typ.tuerVorlauf);
    }
    for (const r of e.ringe || []) this.stundenschlag(ctx, e, r, typ);
    for (const h of (e.angriff && e.angriff.haende) || []) this.zeigerStrahl(ctx, e, h, typ);
  },

  // Eine Glocke der Turmuhr: Zielring und wachsender Schatten, kurz davor das fallende Gewicht, dann der Schlag.
  uhrGlocke(ctx, b, typ) {
    const q = this.bildschirm(b.x, b.y), x = Math.round(q.x), y = Math.round(q.y);
    const glocke = (name, unten) => { // unten: Höhe des Glockenrands
      const g = Bilder.holen(name);
      if (g) ctx.drawImage(g, x - 40, unten - 66, 80, 80);
      else { ctx.fillStyle = "#101018"; ctx.fillRect(x - 24, unten - 46, 48, 48); ctx.fillStyle = "#ffb638"; ctx.fillRect(x - 20, unten - 42, 40, 40); }
    };
    if (b.vor > 0) {
      const anteil = 1 - b.vor / typ.glockenVorlauf; // 0 bis 1
      const rot = b.vor < 16 && Math.floor(b.vor / 3) % 2 === 0;
      this.flaeche(ctx, b, typ.glockenRadius, "rgba(0,0,0," + (0.12 + 0.4 * anteil).toFixed(2) + ")", rot ? "rgba(255,70,70,0.95)" : "rgba(255,210,60,0.85)", true); // Zielring (fertige Größe)
      this.flaeche(ctx, b, typ.glockenRadius * (0.25 + 0.75 * anteil), "rgba(20,10,0," + (0.2 + 0.5 * anteil).toFixed(2) + ")", "rgba(0,0,0,0)", false); // wachsender Schatten
      if (b.vor <= 12) glocke("uhr-glocke", y + 14 - b.vor * 22); // die Glocke fällt von oben herab
    } else {
      const seit = typ.glockenDauer - b.rest, k = Math.max(0, Math.min(2, Math.floor((seit * 3) / typ.glockenDauer))), staub = Bilder.holen("uhr-schlag-" + k);
      if (staub) ctx.drawImage(staub, x - 76, y - 60, 152, 120); // der Rand des Staubs liegt auf der Gefahrenzone (glockenRadius)
      else this.flaeche(ctx, b, typ.glockenRadius, "rgba(255,230,120," + (0.35 + 0.5 * b.rest / typ.glockenDauer).toFixed(2) + ")", "rgba(255,255,255,0.95)", false);
      glocke("uhr-glocke-" + (seit < 3 ? 0 : 1 + (Math.floor(seit / 3) % 2)), y + 14); // schlägt auf und schwingt nach
    }
  },

  // Angekündigter Stundenschlag (#88): je Geschoss ein Pfeil rund um die Uhr, der wächst und am Ende rot blinkt; wo keine Pfeile sind, ist die Lücke.
  stundenschlag(ctx, e, r, typ) {
    const anteil = 1 - r.vor / typ.ringVorlauf, rot = r.vor < 16 && Math.floor(r.vor / 3) % 2 === 0;
    ctx.save();
    for (const v of Kern.ringRichtungen(r)) {
      const a = this.bildschirm(e.x + v.x * 1.75, e.y + v.y * 1.95), b = this.bildschirm(e.x + v.x * (2.0 + 0.7 * anteil), e.y + v.y * (2.2 + 0.7 * anteil));
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ex = (b.x - a.x) / l * 2, ey = (b.y - a.y) / l * 2;
      for (const [farbe, breite, rand] of [["#241c32", 10, 1], [rot ? "#e64b42" : "#ed9630", 6, 0], [rot ? "#ffb0a0" : "#ffeb7b", 2, 0]]) {
        ctx.fillStyle = farbe;
        this.pixelBalken(ctx, { x: a.x - ex * rand, y: a.y - ey * rand }, { x: b.x + ex * rand, y: b.y + ey * rand }, breite);
        ctx.fill();
      }
    }
    ctx.restore();
  },

  // Ein Zeiger auf dem Boden: vor dem Fegen eine gestrichelte Warnlinie mit Pfeilen in die Drehrichtung, dann der Strahl (so breit wie die Gefahrenzone samt Figur).
  // abPx: so weit vor der Mitte der Uhr beginnt die Linie (Pixel; für das zweite Zeichnen über der Uhr, damit das Ziffernblatt frei bleibt).
  zeigerStrahl(ctx, e, h, typ, abPx = 0) {
    const punkt = (winkel, l) => this.bildschirm(e.x + Math.cos(winkel) * l, e.y + Math.sin(winkel) * l);
    const linie = (von, bis, farbe, breite, luecke, versatz) => { ctx.fillStyle = farbe; this.pixelBalken(ctx, von, bis, breite, luecke, versatz); ctx.fill(); };
    const mitte = punkt(h.a, 0), b = punkt(h.a, h.laenge), lang = Math.hypot(b.x - mitte.x, b.y - mitte.y) || 1;
    const a = { x: mitte.x + (b.x - mitte.x) * abPx / lang, y: mitte.y + (b.y - mitte.y) * abPx / lang };
    ctx.save();
    if (h.vor > 0) {
      const farbe = Math.floor(h.vor / 5) % 2 === 0 ? "#ff4646" : "#ffe678";
      linie(a, b, "rgba(36,28,50,0.75)", 10); // dunkler Rand: auf jedem Boden zu sehen
      linie(a, b, farbe, 6, [14, 10]);
      const s = h.da < 0 ? -1 : 1;
      for (let l = 3; l < h.laenge - 0.3; l += 2.2) { // Pfeile: dorthin fegt er gleich
        const f = punkt(h.a + (s * 0.2) / l, l), m = punkt(h.a + (s * 0.75) / l, l), o = punkt(h.a + (s * 0.4) / l, l - 0.28), u = punkt(h.a + (s * 0.4) / l, l + 0.28);
        for (const [stil, breite] of [["#241c32", 10], [farbe, 6]]) for (const [von, bis] of [[f, m], [o, m], [u, m]]) linie(von, bis, stil, breite);
        ctx.fillStyle = farbe;
        ctx.fillRect(Math.round(m.x / 2) * 2 - 4, Math.round(m.y / 2) * 2 - 4, 8, 8); // Spitze: die drei Striche treffen sich hier
      }
    } else {
      const breit = 2 * (typ.zeigerRadius + 0.2) * this.KACHEL_B;
      linie(a, b, "rgba(230,75,66,0.5)", breit); // so weit reicht die Gefahr
      if (this.mitMuster()) { ctx.globalAlpha = 0.6; linie(a, b, this.gefahrMuster(ctx), breit); ctx.globalAlpha = 1; }
      for (const seite of [-1, 1]) linie(a, b, "#ff8150", 2, [10, 6], seite * (breit / 2 - 2));
      linie(a, b, "#241c32", 18); // der Zeiger selbst: Messing, Licht auf der oberen Kante
      linie(a, b, "#c8732c", 14);
      linie(a, b, "#ffb638", 10);
      const oben = b.x >= a.x ? -1 : 1;
      linie(a, b, "#ffeb7b", 4, null, oben * 3);
      linie(a, b, "#784024", 6, [6, 42]); // Nieten
    }
    ctx.restore();
  },

  // Platzhalter für einen Endgegner ohne Bild (zum Beispiel die Ballmaschine, #33): ein Gerät auf zwei Rädern in der Farbe der Phase, oben ein Trichter mit
  // Bällen, vorn eine dunkle Mündung mit Ball. Am Beamer von der Glocke und von den Gegnern gut zu unterscheiden. p: Fußpunkt, gr: Bildgröße in Pixeln.
  platzhalterEndgegner(ctx, p, gr, farbe, e) {
    const fuss = p.y + this.FIGUR_FUSS * this.SKALIERUNG; // Unterkante
    const b = gr * 0.86, h = gr * 0.46, x0 = p.x - b / 2, y0 = fuss - gr * 0.16 - h; // Rumpf
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#101018";
    ctx.fillStyle = "#2b2f3a"; // Räder
    for (const dx of [-0.3, 0.3]) { ctx.beginPath(); ctx.arc(p.x + gr * dx, fuss - gr * 0.1, gr * 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = "#c9ced8"; // Trichter
    ctx.beginPath();
    ctx.moveTo(x0 + b * 0.12, y0 - gr * 0.26);
    ctx.lineTo(x0 + b * 0.88, y0 - gr * 0.26);
    ctx.lineTo(x0 + b * 0.7, y0 + 2);
    ctx.lineTo(x0 + b * 0.3, y0 + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#d7ff3a"; // Bälle im Trichter
    for (const [bx, by] of [[0.3, -0.16], [0.5, -0.2], [0.7, -0.16], [0.42, -0.07], [0.6, -0.07]]) { ctx.beginPath(); ctx.arc(x0 + b * bx, y0 + gr * by, gr * 0.055, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = farbe; // Rumpf in der Phasenfarbe
    ctx.beginPath();
    ctx.rect(x0, y0, b, h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.25)"; // Glanz
    ctx.fillRect(x0 + 4, y0 + 4, b - 8, h * 0.18);
    const mx = p.x, my = y0 + h * 0.52, mr = gr * 0.17; // Mündung
    ctx.fillStyle = "#14161c";
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.abklingzeit > 0 && e.abklingzeit < 14 ? "#d7ff3a" : "#3a3f4c"; // der Ball glimmt kurz vor dem Wurf
    ctx.beginPath();
    ctx.arc(mx, my, mr * 0.55, 0, Math.PI * 2);
    ctx.fill();
  },

  // Schutzpause des Endgegners: goldener, pulsierender Schild um den Körper (kein Schaden möglich).
  schutzschild(ctx, e, p, typ) {
    const gr = (typ.bildGroesse || 32) * this.SKALIERUNG;
    const puls = 1 + 0.06 * Math.sin(e.schutz / 3);
    const mx = p.x;
    const my = p.y - gr * 0.42;
    ctx.save();
    ctx.globalAlpha = e.schutz < 20 && Math.floor(e.schutz / 3) % 2 === 0 ? 0.35 : 0.9; // blinkt kurz vor dem Ende
    ctx.fillStyle = "rgba(255, 215, 80, 0.22)";
    ctx.strokeStyle = "#ffd84a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(mx, my, gr * 0.62 * puls, gr * 0.58 * puls, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  // Ankündigung eines Helfers: Kreis auf dem Boden, der sich in den letzten ticks Ticks zuzieht.
  helferKreis(ctx, ort, ticks, vorlauf) {
    const p = this.bildschirm(ort.x, ort.y);
    const anteil = Math.max(0, Math.min(1, ticks / vorlauf));
    const r = 0.25 + 0.55 * anteil; // in Kacheln
    ctx.save();
    ctx.fillStyle = "rgba(255, 120, 60, 0.25)";
    this.pixelOval(ctx, p.x, p.y, r * this.KACHEL_B, r * this.KACHEL_H);
    ctx.fill();
    this.schraffiere(ctx);
    ctx.fillStyle = Math.floor(ticks / 4) % 2 === 0 ? "#ffd84a" : "#ff7a3c";
    this.pixelRing(ctx, p.x, p.y, r * this.KACHEL_B, r * this.KACHEL_H);
    ctx.fill();
    ctx.restore();
  },

  // === Der Funktionator (#85, #97): Bild mit acht Blickrichtungen zur nächsten Figur (PR #91), mit Schein und Schild in der Farbe der Phase; ohne Bild die Zeichnung aus Code-Formen ===
  // Taschenrechner-Kopf mit zwei Augen im Display, Körper als Schultafel („f(x)“, Phase 2 „f′(x)“, Phase 3 „∫f dx“); Rahmen und Display in der Farbe der Phase.
  // Nach dem Phasenwechsel (e.schutz > 0) blinkt er, am Anfang der Schutzzeit läuft ein Ring nach außen (FUNKTIONATOR.animationTicks). Schwebt er (Phase 3, auf dem Weg
  // in die Mitte), ist er halb durchsichtig ohne Schatten. Doppelter Schaden: goldenes Leuchten und „×2“. Phase 3: die Zahlen im Kreis.
  funktionator(ctx, e, typ) {
    const p = this.bildschirm(e.x, e.y);
    const phase = typ.phasen[e.phase] || typ.phasen[Object.keys(typ.phasen)[0]];
    const nr = Math.max(0, Object.keys(typ.phasen).indexOf(e.phase));
    const blinkt = e.blinken > 0 && Math.floor(e.blinken / 2) % 2 === 0;
    const geschuetzt = e.schutz > 0;
    const schweben = Math.sin(this.jetzt / 14) * 3;
    this.funktionatorZahlen(ctx, e);
    ctx.save();
    if (e.doppelt > 0) { // doppelter Schaden (#97): goldener Schein hinter dem Boss
      const puls = 0.6 + 0.4 * Math.abs(Math.sin(this.jetzt / 5));
      const glanz = ctx.createRadialGradient(p.x, p.y - 40, 10, p.x, p.y - 40, 110);
      glanz.addColorStop(0, "rgba(255,230,80," + (0.75 * puls).toFixed(2) + ")");
      glanz.addColorStop(1, "rgba(255,200,40,0)");
      ctx.fillStyle = glanz;
      ctx.beginPath(); ctx.arc(p.x, p.y - 40, 110, 0, Math.PI * 2); ctx.fill();
    }
    if (e.schwebt) ctx.globalAlpha = 0.55;
    else {
      ctx.fillStyle = "rgba(0,0,0,0.4)"; // Schatten
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4, 46, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const nah = this.naechsteFigurFuer(e), richtung = nah ? Bilder.richtungVon(nah.x - e.x, nah.y - e.y) : null;
    const grund = "funktionator-" + (richtung || "unten"), film = this.film(grund, 0, grund); // von vorn: Mund als laufende Kurve, Abtastzeile, Tasten
    const bild = Bilder.holen(film || grund) || Bilder.holen("funktionator");
    if (bild) { // 96 × 96 Bildpixel, Füße auf dem Boden; so hoch wie die Zeichnung, der Kopf bleibt unter dem Lebensbalken
      const gr = this.FUNKTIONATOR_BILD, x = Math.round(p.x - gr / 2), y = Math.round(p.y - gr + 8 + schweben);
      if (geschuetzt && Math.floor(this.jetzt / 4) % 2 === 0) ctx.globalAlpha *= 0.45;
      ctx.save();
      ctx.shadowColor = phase.farbe; ctx.shadowBlur = 16; // Schein in der Farbe der Phase
      ctx.drawImage(bild, x, y, gr, gr);
      ctx.restore();
      if (blinkt) ctx.drawImage(this.eliteFlaeche(film || "funktionator-" + (richtung || ""), bild, "#ffffff", 0.5, false), x, y, gr, gr); // getroffen: heller
      const text = ["f(x)", "f\u2032(x)", "\u222bf dx"][nr]; // Schild an den Füßen: welche Phase
      ctx.font = "italic bold 18px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#1f5a3c"; ctx.strokeStyle = phase.farbe; ctx.lineWidth = 3;
      ctx.fillRect(p.x - 32, p.y + 4, 64, 22); ctx.strokeRect(p.x - 32, p.y + 4, 64, 22);
      ctx.fillStyle = "#f4f1e4"; ctx.fillText(text, p.x, p.y + 16);
      this.funktionatorWechsel(ctx, e, p, phase);
      ctx.restore();
      this.funktionatorDoppelt(ctx, e, p);
      return;
    }
    ctx.translate(p.x, p.y); // etwas kleiner zeichnen (Maße unten für Faktor 1): der Kopf bleibt unter dem Lebensbalken
    ctx.scale(0.8, 0.8);
    ctx.translate(-p.x, -p.y);
    if (geschuetzt && Math.floor(this.jetzt / 4) % 2 === 0) ctx.globalAlpha = 0.45; // blinkt, solange er unverwundbar ist
    const y0 = p.y - 8 + schweben; // Unterkante der Tafel
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#101018";
    // Beine
    ctx.fillStyle = "#3a2a1a";
    ctx.fillRect(p.x - 26, y0 - 4, 8, 12);
    ctx.fillRect(p.x + 18, y0 - 4, 8, 12);
    // Körper: Tafel mit Holzrahmen in der Phasenfarbe
    const tb = 96, th = 58, tx = p.x - tb / 2, ty = y0 - th;
    ctx.fillStyle = phase.farbe;
    ctx.fillRect(tx - 6, ty - 6, tb + 12, th + 12);
    ctx.strokeRect(tx - 6, ty - 6, tb + 12, th + 12);
    ctx.fillStyle = blinkt ? "#ffffff" : "#1f5a3c";
    ctx.fillRect(tx, ty, tb, th);
    ctx.strokeRect(tx, ty, tb, th);
    ctx.fillStyle = blinkt ? "#1f5a3c" : "#f4f1e4";
    ctx.font = "italic bold 26px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(["f(x)", "f\u2032(x)", "\u222bf dx"][nr], p.x, ty + th / 2 + 1);
    ctx.fillStyle = "rgba(255,255,255,0.25)"; // Kreidespuren
    ctx.fillRect(tx + 8, ty + th - 10, 30, 3);
    ctx.fillRect(tx + tb - 34, ty + 8, 24, 2);
    // Arme: links ein Stück Kreide, rechts ein Zeigestock
    ctx.strokeStyle = "#101018";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tx - 6, ty + 18); ctx.lineTo(tx - 22, ty + 34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx + tb + 6, ty + 18); ctx.lineTo(tx + tb + 22, ty + 4); ctx.stroke();
    ctx.strokeStyle = "#c99a62";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx + tb + 22, ty + 4); ctx.lineTo(tx + tb + 34, ty - 20); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(tx - 27, ty + 32, 8, 5);
    // Kopf: Taschenrechner
    const kb = 62, kh = 60, kx = p.x - kb / 2, ky = ty - 6 - kh + 4;
    ctx.fillStyle = blinkt ? "#ffffff" : "#4a5160";
    ctx.strokeStyle = "#101018";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(kx, ky, kb, kh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ["#b9e3a0", "#f3e27a", "#ff9a8a"][nr]; // Display mit Augen (Farbe der Phase)
    ctx.fillRect(kx + 7, ky + 7, kb - 14, 24);
    ctx.strokeRect(kx + 7, ky + 7, kb - 14, 24);
    const ziel = this.naechsteFigurFuer(e);
    const blick = ziel ? { x: Math.max(-1, Math.min(1, (ziel.x - e.x) / 4)), y: Math.max(-1, Math.min(1, (ziel.y - e.y) / 4)) } : { x: 0, y: 0 };
    for (const dx of [-11, 11]) {
      ctx.fillStyle = "#f8fff0";
      ctx.beginPath(); ctx.arc(p.x + dx, ky + 19, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#101018";
      ctx.beginPath(); ctx.arc(p.x + dx + blick.x * 3, ky + 19 + blick.y * 3, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "#101018"; // böse Brauen
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - 18, ky + 10); ctx.lineTo(p.x - 5, ky + 13); ctx.moveTo(p.x + 18, ky + 10); ctx.lineTo(p.x + 5, ky + 13); ctx.stroke();
    const tasten = ["7", "8", "9", "÷", "4", "5", "6", "×"];
    ctx.font = "bold 9px sans-serif";
    tasten.forEach((t, k) => {
      const bx = kx + 7 + (k % 4) * 12.5, by = ky + 35 + Math.floor(k / 4) * 11;
      ctx.fillStyle = k % 4 === 3 ? "#f08a2e" : "#d7dbe3";
      ctx.fillRect(bx, by, 10, 9);
      ctx.fillStyle = "#101018";
      ctx.fillText(t, bx + 5, by + 5);
    });
    this.funktionatorWechsel(ctx, e, p, phase);
    ctx.restore();
    this.funktionatorDoppelt(ctx, e, p);
  },
  FUNKTIONATOR_BILD: 122, // Kantenlänge in px: in Phase 1 bleibt der Kopf unter dem Lebensbalken
  // Wechsel-Animation: Ring nach außen in der Farbe der neuen Phase
  funktionatorWechsel(ctx, e, p, phase) {
    const F = Kern.FUNKTIONATOR, seit = F.unverwundbarTicks - (e.schutz || 0);
    ctx.globalAlpha = 1;
    if (e.schutz > 0 && seit < F.animationTicks) {
      const q = seit / F.animationTicks;
      for (const [r0, breite] of [[40, 10], [10, 5]]) {
        ctx.strokeStyle = phase.farbe;
        ctx.globalAlpha = (1 - q) * 0.9;
        ctx.lineWidth = breite;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 30, r0 + q * 320, (r0 + q * 320) * 0.75, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  },
  // Über dem Boss: „×2“ bei doppeltem Schaden, „y = 0 · −5 %“ nach dem Ableiten bis 0
  funktionatorDoppelt(ctx, e, p) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#101018";
    if (e.doppelt > 0) {
      const gross = 30 + 4 * Math.abs(Math.sin(this.jetzt / 5));
      ctx.font = "bold " + gross.toFixed(0) + "px sans-serif";
      ctx.fillStyle = "#ffd84a";
      ctx.strokeText("\u00d72", p.x + 58, p.y - 88);
      ctx.fillText("\u00d72", p.x + 58, p.y - 88);
    }
    if (e.angriff && e.angriff.stufe === "muede") { // nach der Klausur (#117)
      ctx.font = Rahmen.schrift(20);
      ctx.fillStyle = "#ffeb7b";
      ctx.strokeText("ERSCH\u00d6PFT", p.x, p.y - 112);
      ctx.fillText("ERSCH\u00d6PFT", p.x, p.y - 112);
      for (let k = 0; k < 3; k++) { // Sterne kreisen über dem Kopf
        const a = this.jetzt / 14 + (k * Math.PI * 2) / 3, x = Math.round((p.x + Math.cos(a) * 40) / 2) * 2, y = Math.round((p.y - 88 + Math.sin(a) * 10) / 2) * 2;
        ctx.fillStyle = "#241c32"; ctx.fillRect(x - 6, y - 4, 12, 8); ctx.fillRect(x - 4, y - 6, 8, 12);
        ctx.fillStyle = "#ffca43"; ctx.fillRect(x - 4, y - 2, 8, 4); ctx.fillRect(x - 2, y - 4, 4, 8);
      }
    }
    if (e.abgeleitet > 0) {
      const t = 1 - e.abgeleitet / Kern.FUNKTIONATOR.warnTicks;
      ctx.globalAlpha = Math.min(1, 2 - 2 * t);
      ctx.font = "bold 26px serif";
      ctx.fillStyle = "#ffe15a";
      ctx.strokeText((e.angriff && e.angriff.selbst ? "Treffer!  \u22125 %" : "y = 0  \u2192  \u22125 %"), p.x, p.y - 100 - 30 * t);
      ctx.fillText((e.angriff && e.angriff.selbst ? "Treffer!  \u22125 %" : "y = 0  \u2192  \u22125 %"), p.x, p.y - 100 - 30 * t);
    }
    ctx.restore();
  },
  // Phase 3: die Zahlen im Kreis (Kern.funktionatorZahlen), leuchtende Kreise mit der Ziffer; so groß, wie sie treffen
  // (#117) Sind sie weggeflogen, wachsen neue nach; kurz vor dem Losfliegen blinken sie.
  funktionatorZahlen(ctx, e) {
    const F = Kern.FUNKTIONATOR, waechst = e.ringLeer > 0;
    if (waechst && e.ringLeer > F.ringWachs) return;
    const zahlen = Kern.funktionatorZahlen(waechst ? { ...e, ringLeer: 0 } : e), anteil = waechst ? 1 - e.ringLeer / F.ringWachs : 1;
    if (zahlen.length === 0) return;
    ctx.save();
    for (const z of zahlen) {
      const q = this.bildschirm(z.x, z.y), x = Math.round(q.x / 2) * 2, y = Math.round(q.y / 2) * 2;
      const b = Bilder.holen("kreiszahl-" + z.wert), gr = waechst ? 24 : 48;
      ctx.globalAlpha = waechst ? 0.35 + 0.4 * anteil : 1;
      ctx.fillStyle = e.schleuder > 0 && Math.floor(e.schleuder / 4) % 2 === 0 ? "rgba(255,216,74,0.6)" : "rgba(229,72,77,0.3)";
      this.pixelOval(ctx, x, y, waechst ? 16 : 30, waechst ? 13 : 26);
      ctx.fill();
      if (b) ctx.drawImage(b, x - gr / 2, y - gr / 2, gr, gr);
      else { ctx.fillStyle = "#e5484d"; ctx.fillRect(x - gr / 2, y - gr / 2, gr, gr); }
    }
    ctx.restore();
  },
  // Einsetzen (#117): drei Zahlenplatten auf dem Boden, dazu der Punkt, durch den der Graph gehen muss (der Boss)
  wahlPlatten(ctx, e) {
    const F = Kern.FUNKTIONATOR, an = e.angriff, rest = an.ticks / F.wahlTicks;
    const p = this.bildschirm(e.x, e.y);
    ctx.save();
    ctx.fillStyle = Math.floor(this.jetzt / 8) % 2 ? "rgba(255,216,74,0.95)" : "rgba(255,255,255,0.95)"; // Zielkreuz am Boss
    this.pixelRing(ctx, p.x, p.y, 66, 50);
    ctx.fill();
    ctx.fillStyle = "#241c32";
    this.pixelOval(ctx, p.x, p.y, 10, 10);
    ctx.fill();
    ctx.fillStyle = "#ffeb7b";
    this.pixelOval(ctx, p.x, p.y, 6, 6);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = Rahmen.schrift(40);
    const mitRand = (text, x, y, farbe) => {
      ctx.fillStyle = "#241c32";
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2], [-2, 2]]) ctx.fillText(text, x + dx, y + dy);
      ctx.fillStyle = farbe;
      ctx.fillText(text, x, y);
    };
    mitRand("P", p.x + 52, p.y + 34, "#ffeb7b");
    for (const k of an.karten) {
      const q = this.bildschirm(k.x, k.y), x = Math.round(q.x / 2) * 2, y = Math.round(q.y / 2) * 2, b = Bilder.holen("wahlplatte-" + (Math.floor(this.jetzt / 15) % 2));
      ctx.fillStyle = "rgba(20,14,30,0.35)";
      this.pixelOval(ctx, x, y + 6, 46, 32);
      ctx.fill();
      if (b) ctx.drawImage(b, x - 40, y - 30, 80, 60);
      else { ctx.fillStyle = "#166062"; ctx.fillRect(x - 40, y - 30, 80, 60); }
      const text = String(k.wert).replace("-", "\u2212").replace(".", ",");
      mitRand(text, x, y, "#fffbea");
      ctx.fillStyle = "#241c32"; // die Zeit läuft
      ctx.fillRect(x - 32, y + 32, 64, 8);
      ctx.fillStyle = rest < 0.3 ? "#ff5a4a" : "#ffca43";
      ctx.fillRect(x - 30, y + 34, Math.round((60 * rest) / 2) * 2, 4);
    }
    ctx.restore();
  },
  // Die Bahn, auf der die Ziffern der Hände gleich fliegen (#117): gepunktet, dazu ein Leuchten an der Hand
  handBahnen(ctx, e) {
    const F = Kern.FUNKTIONATOR, H = F.hand, h = e.hand, raum = this.raumJetzt;
    const voll = h.vor > 0 ? 1 - h.vor / H.vorlauf : 1;
    ctx.save();
    for (const q of h.seiten) {
      const zug = [];
      for (let u = 0; u < 18; u += 0.25) {
        const v = Kern.funktionWert(q.f, u), x = q.x + u * q.c - v * q.s, y = q.y + u * q.s + v * q.c;
        if (x < 1 || y < 1 || x > raum.breite - 1 || y > raum.hoehe - 1) break;
        const p = this.bildschirm(x, y);
        zug.push({ x: p.x, y: p.y - this.GESCHOSS_HOEHE });
      }
      for (const [farbe, breite] of [["rgba(36,28,50,0.6)", 8], [h.vor > 0 && Math.floor(h.vor / 4) % 2 ? "#ffeb7b" : "#ff8150", 4]]) {
        ctx.fillStyle = farbe;
        ctx.globalAlpha = h.vor > 0 ? 0.35 + 0.65 * voll : 0.4;
        this.pixelZug(ctx, [zug], breite, [6, 14], -this.jetzt * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const p = this.bildschirm(q.x, q.y), r = 8 + 10 * voll; // die Hand lädt auf
      ctx.fillStyle = "rgba(255,129,80,0.45)";
      this.pixelOval(ctx, p.x, p.y - this.GESCHOSS_HOEHE, r + 6, r + 6); ctx.fill();
      ctx.fillStyle = "#ffeb7b";
      this.pixelOval(ctx, p.x, p.y - this.GESCHOSS_HOEHE, r / 2, r / 2); ctx.fill();
    }
    ctx.restore();
  },

  // Boden im Kampf mit dem Funktionator (#85, #97): schwaches Koordinatensystem (Ursprung Raummitte, Striche je Einheit; Phase 3 gedreht um e.winkel), dazu die Gefahr
  // des laufenden Angriffs: in der Warnzeit dünne, blinkende Linien (werden kräftiger) und, wenn die Fläche explodieren wird, die Fläche zwischen Graph und x-Achse
  // schraffiert; in der Laserzeit breite, leuchtende Strahlen (so breit, wie sie treffen: 2 × laserBreite) und beim Knall die Fläche hell. Phase 2: Zielort des Teleports.
  funktionatorBoden(ctx, e) {
    const F = Kern.FUNKTIONATOR, raum = this.raumJetzt;
    if (!raum) return;
    const o = { x: raum.breite / 2, y: raum.hoehe / 2 };
    const winkel = e.winkel || 0, c = Math.cos(winkel), sn = Math.sin(winkel);
    const s = (x, y) => this.bildschirm(x, y);
    const imRaum = (u, v, E = F.einheit) => s(o.x + E * (u * c + v * sn), o.y + E * (u * sn - v * c)); // Punkt (u, v) des Systems auf dem Bildschirm
    ctx.save();
    // Achsen (ungedreht: nur im Innenraum; gedreht: über die halbe Diagonale, an der Wand abgeschnitten)
    ctx.beginPath();
    const a0 = s(1, 1), a1 = s(raum.breite - 1, raum.hoehe - 1);
    ctx.rect(a0.x, a0.y, a1.x - a0.x, a1.y - a0.y);
    ctx.clip();
    const R = winkel ? Math.hypot(raum.breite - 2, raum.hoehe - 2) / 2 : null;
    const xs = R ? [-R, R] : [1 - o.x, raum.breite - 1 - o.x], ys = R ? [-R, R] : [o.y - (raum.hoehe - 1), o.y - 1];
    ctx.strokeStyle = e.phase === "endspurt" ? "rgba(255,190,190,0.34)" : "rgba(255,255,255,0.28)";
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    let p = imRaum(xs[0], 0), q = imRaum(xs[1], 0);
    ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    p = imRaum(0, ys[0]); q = imRaum(0, ys[1]);
    ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    ctx.stroke();
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 1.5;
    for (let x = Math.ceil(xs[0]); x <= xs[1]; x++) {
      if (x === 0) continue;
      const m = imRaum(x, 0), m1 = imRaum(x, 0.12), m2 = imRaum(x, -0.12);
      ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.stroke();
      if (x % 2 === 0) { const t = imRaum(x, -0.38); ctx.fillText(String(x).replace("-", "\u2212"), t.x, t.y); }
    }
    for (let y = Math.ceil(ys[0]); y <= ys[1]; y++) {
      if (y === 0) continue;
      const m1 = imRaum(0.12, y), m2 = imRaum(-0.12, y);
      ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.stroke();
      if (y % 2 === 0) { const t = imRaum(-0.42, y); ctx.fillText(String(y).replace("-", "\u2212"), t.x, t.y); }
    }
    ctx.font = "italic bold 16px serif";
    p = imRaum(Math.min(xs[1], raum.breite / 2 - 1.3), 0.45);
    ctx.fillText("x", p.x, p.y);
    p = imRaum(0.4, Math.min(ys[1], raum.hoehe / 2 - 1.3));
    ctx.fillText("y", p.x, p.y);
    const an = e.angriff;
    if (an && an.f && (an.stufe === "warnen" || an.stufe === "laser")) {
      const w = an.winkel || 0;
      // Fläche zwischen Graph und x-Achse (Phase 3): in der Warnzeit schraffiert, beim Knall hell und flackernd
      if (an.flaeche && (an.stufe === "warnen" || an.knall > 0)) this.funktionFlaeche(ctx, an, raum, an.stufe === "laser");
      const schirm = (f, winkel_) => Kern.funktionKurven(f, raum, winkel_).map((zug) => zug.map((pt) => s(pt.x, pt.y)));
      const lagen = an.wander || an.dreh ? Kern.funktionLagen(raum, an) : null;
      if (lagen) { // der Graph wandert oder dreht sich (#117): das ganze Gebiet schwach, das Ende gestrichelt
        const ende = lagen[lagen.length - 1];
        ctx.fillStyle = an.stufe === "warnen" ? "rgba(255,129,80,0.10)" : "rgba(255,129,80,0.06)";
        for (const l of lagen) { this.pixelZug(ctx, schirm(l.f, l.winkel), 24); ctx.fill(); }
        ctx.fillStyle = "rgba(255,216,74,0.8)";
        this.pixelZug(ctx, schirm(ende.f, ende.winkel), 4, [6, 12]);
        ctx.fill();
      }
      for (const f of [an.f, an.f2].filter(Boolean)) {
        const zuege = schirm(f, w), male = (farbe, breite, luecke, versatz) => { ctx.fillStyle = farbe; this.pixelZug(ctx, zuege, breite, luecke, versatz); ctx.fill(); };
        if (an.stufe === "warnen") {
          const anteil = 1 - an.ticks / (an.warn || F.warnTicks), hell = Math.floor(an.ticks / 5) % 2 === 0; // 0 bis 1
          male("rgba(36,28,50,0.7)", 8 + 2 * anteil, [18, 10], this.jetzt);
          male(an.selbst ? (hell ? "#88dfae" : "#ffeb7b") : hell ? "#ff465a" : "#ffdc5a", 4 + 2 * anteil, [18, 10], this.jetzt);
        } else {
          const breit = 2 * F.laserBreite * this.KACHEL_H, puls = Math.floor(this.jetzt / 3) % 2 ? 4 : 0;
          if (an.selbst) { male("rgba(65,185,154,0.4)", breit + 8 + puls); male("#41b99a", breit - 6); male("#ceffc0", 8); } // richtige Zahl: der Laser trifft nur ihn
          else { male("rgba(255,60,90,0.35)", breit + 12 + puls); male("#aa3444", breit); male("#ff5a6e", breit - 6); male("#ffca43", 12); male("#fff8d8", 6); }
        }
      }
      if (lagen && an.stufe === "warnen") for (const zug of schirm(an.f, w)) { // Pfeile: dorthin wandert er
        const ziel = Kern.funktionLagen(raum, an), nah = ziel[Math.min(2, ziel.length - 1)], neu = schirm(nah.f, nah.winkel).flat();
        for (let k = Math.floor(zug.length * 0.2); k < zug.length; k += Math.max(8, Math.floor(zug.length * 0.3))) {
          const a = zug[k];
          let d;
          if (an.wander) d = { x: Math.sign(an.wander), y: 0 };
          else { const m = s(o.x, o.y), rx = (a.x - m.x) / this.KACHEL_B, ry = (a.y - m.y) / this.KACHEL_H, l = Math.hypot(rx, ry) || 1, v = Math.sign(an.dreh); if (l < 2 || neu.length === 0) continue; d = { x: (-ry / l) * v, y: (rx / l) * v }; }
          const sp = { x: a.x + d.x * 40, y: a.y + d.y * 40 }, fl = [[0.6, 1], [-0.6, 1]].map(([q]) => ({ x: a.x + d.x * 26 - d.y * 20 * q, y: a.y + d.y * 26 + d.x * 20 * q }));
          for (const [farbe, breite] of [["#241c32", 10], ["#ffdc5a", 6]]) { ctx.fillStyle = farbe; for (const [von, bis] of [[{ x: a.x + d.x * 10, y: a.y + d.y * 10 }, sp], [fl[0], sp], [fl[1], sp]]) { this.pixelBalken(ctx, von, bis, breite); ctx.fill(); } }
        }
      }
    }
    ctx.restore();
    for (const n of Bilder.RECHEN_TEILE) Bilder.holen(n); // jetzt anfragen: bei der ersten Ziffer sind sie da
    if (an && an.stufe === "wahl") this.wahlPlatten(ctx, e);
    if (e.hand) this.handBahnen(ctx, e);
    if (e.teleport) { // Zielort des Teleports: Kreis, der sich bis zum Sprung zusammenzieht, dazu ein Fadenkreuz
      const t = this.bildschirm(e.teleport.x, e.teleport.y), rest = e.teleport.ticks / F.teleportVorlauf;
      const rx = (F.radius + 0.25 + rest * 1.2) * this.KACHEL_B, ry = (F.radius + 0.25 + rest * 1.2) * this.KACHEL_H;
      ctx.save();
      ctx.fillStyle = "rgba(242,194,48," + (0.18 + 0.25 * (1 - rest)).toFixed(2) + ")";
      this.pixelOval(ctx, t.x, t.y, rx, ry);
      ctx.fill();
      ctx.fillStyle = Math.floor(e.teleport.ticks / 4) % 2 === 0 ? "rgba(255,80,80,0.95)" : "rgba(255,230,120,0.95)";
      this.pixelRing(ctx, t.x, t.y, rx, ry);
      ctx.fill();
      for (const [a, b] of [[{ x: t.x - rx * 0.5, y: t.y }, { x: t.x + rx * 0.5, y: t.y }], [{ x: t.x, y: t.y - ry * 0.5 }, { x: t.x, y: t.y + ry * 0.5 }]]) { this.pixelBalken(ctx, a, b, 4); ctx.fill(); }
      ctx.restore();
    }
  },
  // Fläche zwischen dem Graphen von an.f und der x-Achse (gedreht um an.winkel) als Polygon je zusammenhängendem Stück; schraffiert (Warnung) oder hell (Knall)
  funktionFlaeche(ctx, an, raum, knall) {
    const F = Kern.FUNKTIONATOR, o = { x: raum.breite / 2, y: raum.hoehe / 2 }, w = an.winkel || 0, c = Math.cos(w), sn = Math.sin(w);
    const E = an.f.einheit || F.einheit, R = Math.hypot(raum.breite - 2, raum.hoehe - 2) / 2 / E;
    const pkt = (u, v) => this.bildschirm(o.x + E * (u * c + v * sn), o.y + E * (u * sn - v * c));
    ctx.save();
    if (!this.schraffur) {
      const k = document.createElement("canvas");
      k.width = 14; k.height = 14;
      const g = k.getContext("2d");
      g.strokeStyle = "rgba(255,120,40,0.9)";
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(-2, 16); g.lineTo(16, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(12, 16); g.lineTo(16, 12); g.stroke();
      this.schraffur = ctx.createPattern(k, "repeat");
    }
    ctx.fillStyle = knall ? "rgba(255," + (180 + Math.floor(60 * Math.sin(this.jetzt))) + ",80,0.75)" : this.schraffur;
    ctx.strokeStyle = knall ? "rgba(255,255,255,0.9)" : "rgba(255,120,40,0.9)";
    ctx.lineWidth = 2;
    let stueck = [];
    const zeichne = () => {
      if (stueck.length < 2) { stueck = []; return; }
      ctx.beginPath();
      stueck.forEach((pt, k) => { const r = pkt(pt.u, pt.v); if (k === 0) ctx.moveTo(r.x, r.y); else ctx.lineTo(r.x, r.y); });
      for (let k = stueck.length - 1; k >= 0; k--) { const r = pkt(stueck[k].u, 0); ctx.lineTo(r.x, r.y); }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      stueck = [];
    };
    for (let u = -R; u <= R + 1e-9; u += 0.05) {
      const v = Kern.funktionWert(an.f, u);
      if (!Number.isFinite(v)) { zeichne(); continue; }
      stueck.push({ u, v: Math.max(-R, Math.min(R, v)) });
    }
    zeichne();
    ctx.restore();
  },

  // Lebensbalken des Funktionators oben in der Mitte (links Herzen, rechts die Mini-Karte bleiben frei): Name und Phase, darunter der Balken mit drei Abschnitten
  // (grün über 66 %, gelb bis 33 %, rot darunter; Grenzen aus FUNKTIONATOR.phasenGrenzen) und Marken an den Grenzen. Unverwundbar: goldener, pulsierender Rahmen.
  // Darunter steht während des Angriffs die Gleichung (in der Warnzeit groß). Beim Phasenwechsel blitzt das Spielfeld kurz hell auf.
  funktionatorBalken(ctx, zustand, g, typ) {
    const F = Kern.FUNKTIONATOR;
    const gr = this.groesse(zustand.raum);
    const phase = this.phasenAnzeige(typ, g.phase);
    const anteil = Math.max(0, Math.min(1, g.leben / (g.lebenMax || typ.leben)));
    const breite = Math.min(520, gr.breite - 2 * 330), hoehe = 40;
    const x0 = (gr.breite - breite) / 2, y0 = 4;
    const geschuetzt = g.schutz > 0;
    const seit = F.unverwundbarTicks - (g.schutz || 0);
    ctx.save();
    if (geschuetzt && seit < F.animationTicks) { // Blitz beim Phasenwechsel
      ctx.fillStyle = "rgba(255,255,255," + (0.55 * (1 - seit / F.animationTicks)).toFixed(2) + ")";
      ctx.fillRect(0, 0, gr.breite, gr.hoehe);
    }
    Rahmen.feld(ctx, x0 - 12, y0, breite + 24, hoehe + 2, { rand: "#ffca43", farbe: "#241c32", deckung: 1 });
    ctx.fillStyle = "#ffffff";
    ctx.font = Rahmen.schrift(20);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(typ.name, x0, y0 + 11);
    ctx.font = Rahmen.schrift(20);
    ctx.textAlign = "right";
    ctx.fillStyle = phase.farbe;
    ctx.fillText(phase.name + (geschuetzt ? " · geschützt" : ""), x0 + breite, y0 + 11);
    const by = y0 + 21, bh = 13;
    const grenzen = [1].concat(F.phasenGrenzen, [0]); // 1, 0.66, 0.33, 0
    const namen = Object.keys(typ.phasen);
    ctx.fillStyle = "#24161a";
    ctx.fillRect(x0, by, breite, bh);
    namen.forEach((n, k) => { // Abschnitt k reicht von grenzen[k + 1] bis grenzen[k]
      const von = grenzen[k + 1], bis = grenzen[k], farbe = typ.phasen[n].farbe;
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = farbe;
      ctx.fillRect(x0 + breite * von, by, breite * (bis - von), bh);
      ctx.globalAlpha = 1;
      const voll = Math.max(0, Math.min(bis, anteil) - von);
      if (voll > 0) {
        ctx.fillStyle = farbe;
        ctx.fillRect(x0 + breite * von, by, breite * voll, bh);
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.fillRect(x0 + breite * von, by, breite * voll, 4);
      }
    });
    const puls = 0.5 + 0.5 * Math.abs(Math.sin(this.jetzt / 5));
    ctx.strokeStyle = geschuetzt ? "rgba(255,216,74," + (0.5 + 0.5 * puls).toFixed(2) + ")" : "#ffffff";
    ctx.lineWidth = geschuetzt ? 3 : 2;
    ctx.strokeRect(x0, by, breite, bh);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    for (const grz of F.phasenGrenzen) { // Marken bei 66 % und 33 %
      const x = x0 + breite * grz;
      ctx.beginPath(); ctx.moveTo(x, by - 3); ctx.lineTo(x, by + bh + 3); ctx.stroke();
    }
    if (g.doppelt > 0) { // #97: doppelter Schaden, unter dem Balken
      const puls = 0.5 + 0.5 * Math.abs(Math.sin(this.jetzt / 5));
      ctx.fillStyle = "rgba(255,216,74," + (0.75 + 0.25 * puls).toFixed(2) + ")";
      ctx.beginPath();
      ctx.roundRect(x0 + breite / 2 - 120, y0 + hoehe + 4, 240, 24, 6);
      ctx.fill();
      ctx.fillStyle = "#101018";
      ctx.font = Rahmen.schrift(20);
      ctx.textBaseline = "middle";
      ctx.fillText("\u00d72 SCHADEN  " + Math.ceil(g.doppelt / 60) + " s", x0 + breite / 2, y0 + hoehe + 16);
    }
    const kern = (zustand.gegner || []).find((h) => h.typ === "leuchtkern");
    if (kern) { // #97: Kette des Ableitens unter dem Balken, die aktuelle Stufe hell
      const kette = F.kette.map((f) => Kern.funktionText(f).replace("y = ", ""));
      const stufe = kette.length - 1 - Math.max(0, kern.leben);
      ctx.font = "bold 17px serif";
      ctx.textBaseline = "middle";
      const teile = kette.map((t, k) => ({ t, w: ctx.measureText(t).width, k }));
      const pfeil = 22, gesamt = teile.reduce((n, t) => n + t.w, 0) + pfeil * (teile.length - 1) + 74;
      let x = x0 + breite / 2 - gesamt / 2;
      const y = y0 + hoehe + (g.doppelt > 0 ? 42 : 16);
      ctx.fillStyle = "rgba(0,0,0,0.72)";
      ctx.beginPath(); ctx.roundRect(x - 8, y - 12, gesamt + 16, 24, 6); ctx.fill();
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffe15a";
      ctx.fillText("Kern:", x, y);
      x += 58;
      for (const t of teile) {
        ctx.fillStyle = t.k === stufe ? "#ffe15a" : t.k < stufe ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.8)";
        ctx.fillText(t.t, x, y);
        x += t.w;
        if (t.k < teile.length - 1) { ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillText("\u2192", x + 4, y); x += pfeil; }
      }
      ctx.textAlign = "center";
    }
    // Gleichungen des laufenden Angriffs: Sprechblase neben dem Boss, zur Raummitte hin (in der Warnzeit groß und blinkend umrandet); Phase 3 zwei übereinander
    const an = g.angriff;
    if (an && an.f && (an.stufe === "warnen" || an.stufe === "laser" || an.stufe === "wahl")) {
      const texte = [an.f, an.f2].filter(Boolean).map((f) => Kern.funktionText(f));
      if (an.stufe === "wahl") texte.push("Welche Zahl trifft P?");
      if (an.flaeche && (an.stufe === "warnen" || an.knall > 0)) texte[0] += "  \u2192 Fl\u00e4che!";
      const warnen = an.stufe !== "laser";
      const gross = (warnen ? 38 : 26) * (texte.length > 1 ? 0.8 : 1);
      ctx.font = "bold " + gross.toFixed(0) + "px serif";
      const tb = Math.max(...texte.map((t) => ctx.measureText(t).width)) + 28, zeile = gross + 6, th = zeile * texte.length + 12;
      const p = this.aufSchirm(g.x, g.y);
      const rechts = g.x < zustand.raum.breite / 2;
      const oben = y0 + hoehe + 6 + (kern ? 30 : 0) + (g.doppelt > 0 ? 28 : 0);
      const mitte = !!(typ.phasen[g.phase] && typ.phasen[g.phase].mitte); // Phase 3: die Blase steht oben unter dem Balken (der Boss in der Mitte ist von Zahlen und Graphen umgeben)
      const bx = mitte ? (gr.breite - tb) / 2 : Math.max(4, Math.min(gr.breite - tb - 4, rechts ? p.x + 62 : p.x - 62 - tb));
      const byy = mitte ? oben : Math.max(oben, Math.min(gr.hoehe - th - 4, p.y - 60 - th / 2));
      ctx.fillStyle = "rgba(255,255,250,0.94)";
      ctx.strokeStyle = warnen && Math.floor(an.ticks / 5) % 2 === 0 ? "#e0203f" : "#101018";
      ctx.lineWidth = warnen ? 4 : 3;
      ctx.beginPath();
      ctx.roundRect(bx, byy, tb, th, 10);
      ctx.fill();
      ctx.stroke();
      const spitze = rechts ? bx : bx + tb; // Spitze der Blase zeigt auf den Boss
      if (!mitte) {
        ctx.beginPath();
        ctx.moveTo(spitze, byy + th * 0.35);
        ctx.lineTo(rechts ? p.x + 34 : p.x - 34, p.y - 50);
        ctx.lineTo(spitze, byy + th * 0.7);
        ctx.fill();
        ctx.stroke();
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      texte.forEach((t, k) => {
        ctx.fillStyle = warnen ? (k === 0 && an.flaeche ? "#c04a00" : "#b0102a") : "#101018";
        ctx.fillText(t, bx + tb / 2, byy + 6 + zeile * k + zeile / 2 + 1);
      });
    }
    ctx.restore();
  },

  // Kündigt der Gegner einen Ansturm an (Spitzer: phase "zielen"; Endgegner: stoss "zielen")? Dann { ticks, laenge } (Länge in Kacheln), sonst null.
  anlaufVon(e) {
    const typ = Kern.GEGNERTYPEN[e.typ];
    if (e.phase === "zielen" && e.richtung && typ.ansturmTempo) return { ticks: e.phaseTicks || 0, laenge: Math.min(3, typ.ansturmTempo * typ.ansturmDauer) };
    if (e.stoss === "zielen" && e.richtung && typ.phasen) { // so weit läuft er wirklich
      const p = typ.phasen[e.phase] && typ.phasen[e.phase].stossTempo ? typ.phasen[e.phase] : Object.values(typ.phasen).find((q) => q.stossTempo); // Werte der aktuellen Phase
      return { ticks: e.stossTicks || 0, laenge: p.stossTempo * p.stossDauer };
    }
    return null;
  },

  // Ausgangstür 'X' in der Wand: wie eine Tür (zu = braun, offen = dunkler Durchgang), dazu ein grünes Schild
  // "AUSGANG", das offen leuchtet und zu abgedunkelt ist.
  ausgangstuer(ctx, i, j, zu, unterste, raum) {
    if (!(unterste && raum && this.seitenTuer(ctx, raum, i, j))) this.block(ctx, i, j, zu ? "tuer-zu" : "tuer-auf", unterste);
    const p = this.bildschirm(i, j);
    const b = !unterste && Bilder.holen(zu ? "ausgang-zu" : "ausgang-auf"); // PR #91; in der niedrigen unteren Randwand bleibt die flache Fassung
    if (b) ctx.drawImage(b, p.x, p.y - this.WAND_H, 32 * this.SKALIERUNG, 32 * this.SKALIERUNG);
    const oben = b ? p.y - this.WAND_H + 2 : p.y + 2; // das Schild "AUSGANG" sitzt auf dem gemalten Schild
    const breite = this.KACHEL_B - 8;
    ctx.save();
    ctx.fillStyle = zu ? "#2f5a3c" : "#2fbf5f";
    ctx.strokeStyle = zu ? "#1c3324" : "#d8ffe2";
    ctx.lineWidth = 2;
    ctx.fillRect(p.x + 4, oben, breite, 16);
    ctx.strokeRect(p.x + 4, oben, breite, 16);
    ctx.fillStyle = zu ? "#9fbfa8" : "#ffffff";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("AUSGANG", p.x + this.KACHEL_B / 2, oben + 8.5);
    ctx.restore();
  },

  // Bosstür (#87), nur Anzeige: Türkacheln, hinter denen der Endgegner wartet: [{ i, j, seite }].
  bossTueren(zustand) {
    const raum = zustand.raum, aus = [];
    if (!zustand.stockwerk) return aus;
    for (const seite of Kern.bossSeiten(zustand.stockwerk)) {
      for (let j = 0; j < raum.hoehe; j++) for (let i = 0; i < raum.breite; i++) {
        if (raum.kacheln[j][i] !== "T") continue;
        if (seite === "N" ? j === 0 : seite === "S" ? j === raum.hoehe - 1 : seite === "W" ? i === 0 : i === raum.breite - 1) aus.push({ i, j, seite });
      }
    }
    return aus;
  },

  // Roter Teppich mit Goldkante von der Bosstür in den Raum, dazu ein roter Schein auf dem Boden (pulsiert, wenn die Tür offen ist).
  bossTeppich(ctx, t, zu) {
    const p = this.bildschirm(t.i, t.j), B = this.KACHEL_B, H = this.KACHEL_H;
    const quer = t.seite === "W" || t.seite === "O", lang = quer ? 2 * B : 2 * H, breit = quer ? 36 : 48;
    const mx = p.x + B / 2, my = p.y + H / 2;
    const r = quer ? { x: t.seite === "W" ? p.x + B : p.x - lang, y: my - breit / 2, b: lang, h: breit }
      : { x: mx - breit / 2, y: t.seite === "N" ? p.y + H : p.y - lang, b: breit, h: lang };
    ctx.save();
    const stoff = Bilder.holen("bossteppich"); // PR #91: kachelbar in Laufrichtung, für die Seitentüren gedreht
    if (stoff) {
      ctx.save();
      ctx.beginPath(); ctx.rect(r.x, r.y, r.b, r.h); ctx.clip();
      ctx.translate(r.x + r.b / 2, r.y + r.h / 2);
      if (quer) ctx.rotate(Math.PI / 2);
      for (let k = -lang / 2; k < lang / 2; k += breit) ctx.drawImage(stoff, -breit / 2, k, breit, breit);
      ctx.restore();
    } else {
    ctx.fillStyle = "#6e1423";
    ctx.fillRect(r.x, r.y, r.b, r.h);
    ctx.fillStyle = "#9c1f32";
    ctx.fillRect(r.x + (quer ? 0 : 8), r.y + (quer ? 8 : 0), r.b - (quer ? 0 : 16), r.h - (quer ? 16 : 0));
    ctx.fillStyle = "#e0a93a"; // Goldkanten an den langen Seiten, Fransen am Ende
    if (quer) {
      ctx.fillRect(r.x, r.y + 4, r.b, 2); ctx.fillRect(r.x, r.y + r.h - 6, r.b, 2);
      for (let k = 2; k < r.h; k += 6) ctx.fillRect(t.seite === "W" ? r.x + r.b : r.x - 4, r.y + k, 4, 2);
    } else {
      ctx.fillRect(r.x + 4, r.y, 2, r.h); ctx.fillRect(r.x + r.b - 6, r.y, 2, r.h);
      for (let k = 2; k < r.b; k += 6) ctx.fillRect(r.x + k, t.seite === "N" ? r.y + r.h : r.y - 4, 2, 4);
    }
    }
    const puls = zu ? 0.16 : 0.34 + 0.12 * Math.sin(this.jetzt / 14);
    const sx = quer ? (t.seite === "W" ? p.x + B : p.x) : mx, sy = quer ? my : (t.seite === "N" ? p.y + H : p.y);
    const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, 130);
    g.addColorStop(0, "rgba(255,60,40," + puls + ")");
    g.addColorStop(1, "rgba(255,60,40,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); // Halbkreis, nur in den Raum hinein
    if (t.seite === "N") ctx.rect(sx - 130, sy, 260, 130);
    else if (t.seite === "S") ctx.rect(sx - 130, sy - 130, 260, 130);
    else ctx.rect(t.seite === "W" ? sx : sx - 130, sy - 130, 130, 260);
    ctx.fill();
    ctx.restore();
  },

  // Totenkopf mit Hörnern, Mitte (x, y), Breite etwa 2 * r. augen: Farbe der Augen.
  bossSchaedel(ctx, x, y, r, augen) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 10, r / 10);
    ctx.fillStyle = "#e0a93a"; // Hörner
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 6, -7); ctx.quadraticCurveTo(s * 15, -7, s * 14, -17); ctx.quadraticCurveTo(s * 9, -13, s * 2, -10);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#f2ead6";
    ctx.beginPath(); ctx.arc(0, -2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-5, 4, 10, 7);
    ctx.fillStyle = "#1a0d14"; // Augenhöhlen, Nase, Zähne
    ctx.beginPath(); ctx.arc(-3.8, -1, 3, 0, Math.PI * 2); ctx.arc(3.8, -1, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1, 3, 2, 2.5);
    ctx.fillRect(-2.4, 7, 1, 4); ctx.fillRect(1.4, 7, 1, 4);
    ctx.fillStyle = augen;
    ctx.beginPath(); ctx.arc(-3.8, -1, 1.6, 0, Math.PI * 2); ctx.arc(3.8, -1, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  // Die Bosstür: dunkles Eisenportal mit Goldrahmen, Totenkopf und Schild "BOSS" zwischen zwei Säulen mit Feuerschalen.
  // zu: Flügel mit Nieten und Riegel, Augen glimmen; offen: rot glühender Durchgang, Augen leuchten. In der niedrigen unteren Randwand die flache Fassung.
  bossTuer(ctx, t, zu) {
    const p = this.bildschirm(t.i, t.j), B = this.KACHEL_B, unten = t.seite === "S", quer = t.seite === "W" || t.seite === "O";
    const y0 = unten ? p.y : p.y - this.WAND_H, h = unten ? this.SOCKEL_OBEN + this.SOCKEL_VORN : this.KACHEL_H + this.WAND_H;
    const mx = p.x + B / 2, puls = 0.5 + 0.5 * Math.sin(this.jetzt / 14);
    const augen = zu ? "#8f2a1e" : puls > 0.5 ? "#ffd640" : "#ff5a30";
    const tor = !unten && Bilder.holen(zu ? "bosstuer-zu" : this.filmOder("bosstuer-auf")); // PR #91; in der niedrigen unteren Randwand bleibt die flache Fassung
    if (tor) {
      ctx.drawImage(tor, p.x, y0, B, h);
      if (!quer) for (const x of [p.x - 32, p.x + B]) { // Feuerschalen links und rechts neben dem Portal, nicht im Gleichtakt
        const feuer = this.film("feuerschale", x * 7, "feuerschale-0");
        if (feuer) { const b = Bilder.holen(feuer); ctx.drawImage(b, x - 8, y0 - 8, b.width * 2, b.height * 2); this.lichtschein(ctx, "255,130,50", x + 16, y0 + 18, 58, 1); continue; }
        const schale = Bilder.holen("feuerschale-" + (Math.floor(this.jetzt / 7 + x) % 4 + 4) % 4);
        if (schale) ctx.drawImage(schale, x, y0, 32, 64); else this.bossSaeule(ctx, x + 8, y0, h, zu);
      }
      return;
    }
    ctx.save();
    ctx.fillStyle = "#e0a93a"; // Goldrahmen
    ctx.fillRect(p.x, y0, B, h);
    ctx.fillStyle = "#1a0d14";
    ctx.fillRect(p.x + 3, y0 + 3, B - 6, h - (unten ? 6 : 3));
    const ix = p.x + 6, iy = y0 + (unten ? 5 : 6), ib = B - 12, ih = h - (unten ? 10 : 6);
    if (zu) { // zwei Eisenflügel mit Nieten, quer der Riegel
      ctx.fillStyle = "#3b3546";
      ctx.fillRect(ix, iy, ib / 2 - 1, ih); ctx.fillRect(ix + ib / 2 + 1, iy, ib / 2 - 1, ih);
      ctx.fillStyle = "#6a6278";
      for (const nx of [ix + 3, ix + ib - 6]) for (let ny = iy + 3; ny < iy + ih - 3; ny += 11) ctx.fillRect(nx, ny, 3, 3);
      if (!unten) {
        ctx.fillStyle = "#8a6a2a"; ctx.fillRect(ix - 2, iy + ih - 13, ib + 4, 7);
        ctx.fillStyle = "#e0a93a"; ctx.fillRect(mx - 5, iy + ih - 16, 10, 12);
        ctx.fillStyle = "#1a0d14"; ctx.fillRect(mx - 1, iy + ih - 12, 2, 5);
      }
    } else { // Glut hinter dem offenen Tor
      const g = ctx.createLinearGradient(0, iy, 0, iy + ih);
      g.addColorStop(0, "#2a0710"); g.addColorStop(0.55, "#7d1420"); g.addColorStop(1, puls > 0.5 ? "#ff6a30" : "#ec5428");
      ctx.fillStyle = g;
      ctx.fillRect(ix, iy, ib, ih);
    }
    if (unten) { // niedrige Randwand: kleiner Kopf, Schrift daneben
      this.bossSchaedel(ctx, p.x + 16, y0 + h / 2 + 2, 7, augen);
      this.bossSchrift(ctx, p.x + 42, y0 + h / 2 + 1, 12);
    } else {
      this.bossSchaedel(ctx, mx, y0 + 34, 11, augen);
      ctx.fillStyle = "#9c1f32"; ctx.fillRect(mx - 22, y0 + 1, 44, 14);
      ctx.strokeStyle = "#e0a93a"; ctx.lineWidth = 2; ctx.strokeRect(mx - 22, y0 + 1, 44, 14);
      this.bossSchrift(ctx, mx, y0 + 8.5, 12);
    }
    // Säulen mit Feuerschale links und rechts; in den Seitenwänden liegt daneben schon der Raum, dort bleibt es beim Portal
    if (!quer) for (const x of [p.x - 18, p.x + B + 2]) this.bossSaeule(ctx, x, y0, h, zu);
    ctx.restore();
  },

  bossSchrift(ctx, x, y, px) {
    ctx.font = Rahmen.schrift(px);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff2c8";
    ctx.fillText("BOSS", x, y);
  },

  // Säule (16 px breit) mit Feuerschale; die Flamme flackert mit dem Tick, bei verschlossener Tür brennt sie kleiner.
  bossSaeule(ctx, x, y, h, zu) {
    const oben = y + 16;
    ctx.fillStyle = "#241a2c"; ctx.fillRect(x, oben, 16, h - 16);
    ctx.fillStyle = "#4a3f58"; ctx.fillRect(x + 3, oben + 4, 4, h - 24); ctx.fillRect(x + 9, oben + 4, 3, h - 24);
    ctx.fillStyle = "#e0a93a"; ctx.fillRect(x - 1, oben, 18, 4); ctx.fillRect(x - 1, y + h - 5, 18, 5);
    const w = Math.sin(this.jetzt / 5 + x), f = (zu ? 8 : 13) + 2 * w;
    for (const [farbe, k] of [["#e0401c", 1], ["#ff9a2a", 0.68], ["#ffe680", 0.36]]) {
      ctx.fillStyle = farbe;
      ctx.beginPath();
      ctx.moveTo(x + 8 - 7 * k, oben); ctx.quadraticCurveTo(x + 8 - 7 * k, oben - f * k * 0.6, x + 8 + w * 1.5, oben - f * k);
      ctx.quadraticCurveTo(x + 8 + 7 * k, oben - f * k * 0.6, x + 8 + 7 * k, oben);
      ctx.closePath(); ctx.fill();
    }
  },

  // Lebensbalken des Endgegners: in der untersten Randwand (dem niedrigen Sockel unter dem Spielfeld), also über keiner Bodenkachel:
  // Figur, Glocke und Geschosse bleiben sichtbar, und oben bleiben Tür, Meldung, Herzen und Mini-Karte frei. Eine Zeile:
  // links Name und Phase, rechts der Balken. Name, Farbe und Grenzen der Phasen stehen im Datensatz der Glocke (Kern.GEGNERTYPEN.*.phasen),
  // Marken an allen Phasengrenzen; in der Schutzpause goldener Rahmen, im Finale pulsiert der Balken rot.
  // Steht in der untersten Wand eine Tür oder der Ausgang, weicht er auf die breiteste freie Strecke aus.
  phasenAnzeige(typ, name) {
    const p = typ.phasen[name] || typ.phasen[Object.keys(typ.phasen)[0]];
    return { name: p.name, farbe: p.farbe, puls: !!p.puls };
  },
  endgegnerBalken(ctx, zustand) {
    const g = (zustand.gegner || []).find((e) => Kern.GEGNERTYPEN[e.typ].endgegner);
    if (!g) return;
    const typ = Kern.GEGNERTYPEN[g.typ];
    if (typ.balkenOben) { this.funktionatorBalken(ctx, zustand, g, typ); return; } // #85: Lebensbalken oben mit drei Farbabschnitten
    const gr = this.groesse(zustand.raum), anzeige = this.phasenAnzeige(typ, g.phase), geschuetzt = g.schutz > 0;
    // Eine Zeile auf der unteren Wand rechts neben den Symbolen; der Name steht im Balken
    const x = 590, b = gr.breite - x - 6, h = 24, y = gr.hoehe - h - 5;
    const puls = anzeige.puls && !this.ruhig() ? Math.abs(Math.sin(this.jetzt / 6)) : 0;
    ctx.save();
    Rahmen.feld(ctx, x, y, b, h, { rand: geschuetzt ? "#fff0c1" : puls > 0.5 ? "#ff8150" : "#ffca43", farbe: anzeige.puls ? "#4a1424" : "#241c32", deckung: 1 });
    this.bossSchaedel(ctx, x + 18, y + h / 2 + 2, 9, geschuetzt ? "#87f2eb" : "#ff5a30");
    const bx = x + 36, bb = b - 42, by = y + 5, bh = h - 10;
    Rahmen.balken(ctx, bx, by, bb, bh, g.leben / (g.lebenMax || typ.leben), geschuetzt ? "#81a8c0" : anzeige.farbe, { leer: "#3a1c2c" }); // im Koop hat die Glocke mehr Leben (lebenMax)
    for (const n of Object.keys(typ.phasen).slice(1)) { // Marken: ab hier die nächste Phase, in deren Farbe
      const mx = Math.round((bx + bb * typ.phasen[n].unter) / 2) * 2;
      ctx.fillStyle = "#241c32"; ctx.fillRect(mx - 3, by - 3, 6, bh + 6);
      ctx.fillStyle = typ.phasen[n].farbe; ctx.fillRect(mx - 1, by - 2, 2, bh + 4);
    }
    const titel = typ.name + " \u2013 " + anzeige.name + (geschuetzt ? " \u00B7 geschützt" : ""); // rechts: der Balken leert sich nach links und bleibt so bis zuletzt sichtbar
    ctx.font = Rahmen.schrift(20);
    this.freieSchrift(ctx, titel, bx + bb - 8 - ctx.measureText(titel).width, y + h / 2 + 1, geschuetzt ? "#87f2eb" : "#fff0c1");
    ctx.restore();
  },

  // Auftritt des Endgegners (#110): Beim Betreten seines Raums schieben sich zwei Streifen mit Bild und Namen ins Bild und wieder hinaus. Das Spiel läuft weiter;
  // steht jemand darunter, ist der Auftritt fast durchsichtig. Merker nur für die Anzeige.
  AUFTRITT_DAUER: 130,
  bossAuftritt(ctx, zustand) {
    const e = (zustand.gegner || []).find((k) => Kern.GEGNERTYPEN[k.typ].endgegner), t = zustand.tick || 0;
    if (!e || zustand.phase === "titel") { if (!e) this.auftritt = null; return; }
    const ort = [zustand.schule || 0, zustand.bossRush ? zustand.bossRush.nr : "", zustand.dunkel ? zustand.dunkel.versuch : "", e.typ].join();
    if (!this.auftritt || this.auftritt.ort !== ort || t < this.auftritt.seit) this.auftritt = { ort, seit: t };
    const alter = t - this.auftritt.seit, D = this.AUFTRITT_DAUER;
    if (alter >= D || zustand.phase !== "spiel") return;
    const typ = Kern.GEGNERTYPEN[e.typ], g = this.groesse(zustand.raum), ruhig = this.ruhig();
    const rein = ruhig ? 1 : Bewegung.weich(alter / 16), rausAnteil = Bewegung.weich((alter - D + 18) / 18), u = ruhig ? 1 : rein * (1 - rausAnteil);
    const h = 116, y = this.figurUnter(zustand, 0, 346, g.breite, h) && !this.figurUnter(zustand, 0, 164, g.breite, h) ? 164 : 346; // unten in der Mitte, sonst unter den Anzeigen oben links
    ctx.save();
    ctx.globalAlpha = (this.figurUnter(zustand, 0, y, g.breite, h) ? 0.55 : 1) * (ruhig ? Math.min(1, alter / 10, (D - alter) / 10) : 1);
    const links = -g.breite * (1 - u), rechts = g.breite * (1 - u);
    ctx.fillStyle = "#241c32"; ctx.fillRect(links, y, g.breite, h);
    ctx.fillStyle = "#712943"; ctx.fillRect(rechts, y + 8, g.breite, h - 16);
    ctx.fillStyle = "#aa3444"; for (let k = -1; k < 24; k++) { const sx = rechts + k * 64 + (ruhig ? 0 : (alter * 1.5) % 64); for (let z = 0; z < 5; z++) ctx.fillRect(sx + z * 8, y + 8 + (4 - z) * 20, 24, 20); }
    ctx.fillStyle = "#ffca43"; ctx.fillRect(links, y + 4, g.breite, 4); ctx.fillRect(links, y + h - 8, g.breite, 4);
    const bild = Bilder.holen(typeof Nacht !== "undefined" ? Nacht.portraet(e) : "portraet-" + e.typ);
    if (bild) { ctx.imageSmoothingEnabled = false; ctx.drawImage(bild, Math.round(links) + 110, y + h - 8 - bild.height * 2, bild.width * 2, bild.height * 2); } // Büste, unten vom Streifen abgeschnitten
    Rahmen.text(ctx, typ.name, rechts + 390, y + 48, 60, { links: true, farbe: "#fff0c1", rand: "#241c32", breite: 640 });
    Rahmen.text(ctx, (this.nacht && Nacht.ZEILE[e.typ]) || this.BOSS_ZEILE[e.typ] || "Endgegner", rechts + 392, y + 88, 20, { links: true, farbe: "#ffca43", rand: "#241c32", breite: 760 });
    ctx.restore();
  },
  BOSS_ZEILE: { schulglocke: "Die Stunde endet, wenn sie es sagt", ballmaschine: "Aufschlag, ob du willst oder nicht", turmuhr: "Deine Zeit läuft ab", funktionator: "Hier zählt jeder Punkt der Kurve" },

  // Ansage beim Wechsel in eine neue Phase: solange die Glocke in der Schutzpause des Wechsels ist (genau die Zeit zum Durchatmen),
  // steht der Name der Phase halbtransparent im Spielfeld ("FINALE!"), oben oder unten, wo keine Figur steht, in der Farbe der Phase, im Finale pulsierend. Im Finale liegt dazu
  // ein roter, pulsierender Rand um das Spielfeld (die ganze Zeit), damit klar ist: jetzt ist es ernst.
  phasenAnsage(ctx, zustand) {
    const g = (zustand.gegner || []).find((e) => Kern.GEGNERTYPEN[e.typ].endgegner);
    if (!g) return;
    const typ = Kern.GEGNERTYPEN[g.typ];
    const gr = this.groesse(zustand.raum);
    const anzeige = this.phasenAnzeige(typ, g.phase);
    ctx.save();
    if (anzeige.puls) {
      const a = 0.18 + 0.22 * Math.abs(Math.sin(this.jetzt / 6));
      const feld = gr.hoehe - this.SOCKEL_OBEN - this.SOCKEL_VORN;
      ctx.lineWidth = 14;
      ctx.strokeStyle = "rgba(255,20,70," + a.toFixed(2) + ")";
      ctx.strokeRect(7, 7, gr.breite - 14, feld - 14);
    }
    const erste = Object.keys(typ.phasen)[0];
    const ansage = typ.statisch ? g.ansage || 0 : g.schutz; // Turmuhr (#76): "schutz" ist dort die geschlossene Klappe, die Ansage zählt "ansage" herunter
    if (ansage > 0 && g.phase !== erste) {
      const rest = ansage / (typ.statisch ? typ.wechselPause : typ.schutzDauer); // 1 bis 0
      const gross = 44 + (anzeige.puls ? 8 * Math.abs(Math.sin(this.jetzt / 4)) : 0);
      // Die Ansage steht oben oder unten, dort, wo weder eine Figur noch die Glocke steht (sonst verdeckt sie die Figur)
      const feld = gr.hoehe - this.SOCKEL_OBEN - this.SOCKEL_VORN;
      const stehen = (zustand.spieler || []).filter((s) => s.herzen > 0).concat([g]).map((e) => this.aufSchirm(e.x, e.y).y);
      const frei = (y) => Math.min(...stehen.map((v) => Math.abs(v - y)));
      const yOben = feld * 0.2, yUnten = feld * 0.8;
      const y = frei(yOben) >= frei(yUnten) ? yOben : yUnten;
      ctx.globalAlpha = Math.min(0.92, rest * 3); // blendet am Ende aus
      ctx.font = Rahmen.schrift(Math.round(gross));
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 9;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#101018";
      const text = anzeige.name.toUpperCase() + "!";
      ctx.strokeText(text, gr.breite / 2, y);
      // Die Phasenfarbe, zur Hälfte mit Weiß gemischt, plus dunkle Kontur: auch dunkelrot (Matchball) liest sich auf hellem Holzboden
      const rgb = [1, 3, 5].map((i) => parseInt(anzeige.farbe.slice(i, i + 2), 16));
      ctx.fillStyle = "rgb(" + rgb.map((c) => Math.round(c + (255 - c) * 0.55)).join(",") + ")";
      ctx.fillText(text, gr.breite / 2, y);
    }
    ctx.restore();
  },

  // Zielstreifen des Ansturm-Gegners auf dem Boden: so breit wie der Gegner (Durchmesser), in Sturmrichtung, halbtransparent.
  // So sieht man, wo es trifft. Er blinkt rot/gelb, solange der Gegner zielt.
  zielstreifen(ctx, e, anlauf) {
    const typ = Kern.GEGNERTYPEN[e.typ];
    const blinkt = Math.floor(anlauf.ticks / 5) % 2 === 0;
    const r = typ.radius;
    const nx = -e.richtung.y * r; // Querrichtung (Halbbreite) in Spielkoordinaten
    const ny = e.richtung.x * r;
    const ex = e.x + e.richtung.x * anlauf.laenge;
    const ey = e.y + e.richtung.y * anlauf.laenge;
    const ecken = [[e.x + nx, e.y + ny], [ex + nx, ey + ny], [ex - nx, ey - ny], [e.x - nx, e.y - ny]].map(([x, y]) => this.bildschirm(x, y));
    ctx.save();
    ctx.beginPath();
    ecken.forEach((q, k) => (k === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
    ctx.closePath();
    ctx.fillStyle = blinkt ? "rgba(255, 60, 60, 0.38)" : "rgba(255, 200, 60, 0.28)";
    ctx.fill();
    this.schraffiere(ctx);
    ctx.strokeStyle = blinkt ? "rgba(255, 60, 60, 0.8)" : "rgba(255, 200, 60, 0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  },

  // Blinkendes "!" über dem Kopf des Gegners, passend zur Bildgröße (Bild 32 px: 16-px-Zeichen, Endgegner 64 px: doppelt so groß).
  warnzeichen(ctx, ticks, p, typ) {
    if (Math.floor(ticks / 5) % 2 !== 0) return;
    const bildH = typ.bildGroesse || 32;
    const faktor = bildH / 32;
    const kopf = p.y - bildH * this.SKALIERUNG + this.FIGUR_FUSS * this.SKALIERUNG; // Oberkante des Gegnerbilds
    const b = Bilder.holen("warnung");
    if (b) {
      const w = b.width * this.SKALIERUNG * faktor;
      const h = b.height * this.SKALIERUNG * faktor;
      ctx.drawImage(b, Math.round(p.x - w / 2), Math.round(kopf - h), w, h);
    } else {
      ctx.save();
      ctx.fillStyle = "#ffcc33";
      ctx.font = Rahmen.schrift(Math.round(40 * faktor));
      ctx.textAlign = "center";
      ctx.fillText("!", p.x, kopf - 6);
      ctx.restore();
    }
  },

  // Eigene Ersatzbilder für Dinge, die kein eigenes Bild haben (sie teilten sich eins mit einem anderen Ding: Pausenbrot = Apfel,
  // Zirkel = Lineal, Radiergummi = Schild, Taschenrechner = Papierflieger). Gezeichnet im 16×16-Raster, Pixel für Pixel vergrößert.
  // Gibt es später ein eigenes Bild, hier den Eintrag löschen und das Bild in `Bilder` eintragen.
  ERSATZ_BILDER: {
    pausenbrot(r) { // Brot mit Schnitten
      r("#4a2c12", 1, 4, 14, 9); r("#d9a050", 2, 5, 12, 7); r("#b8742c", 2, 5, 12, 3);
      for (const x of [4, 7, 10]) r("#f3d9a0", x, 6, 2, 3);
    },
    zirkel(r) { // zwei Schenkel mit Gelenk, ein Schenkel mit Spitze, einer mit Mine
      for (let k = 0; k < 11; k++) { const d = Math.floor(k * 0.45); r("#333845", 6 - d, 4 + k, 4, 1); r("#333845", 8 + d, 4 + k, 4, 1); }
      for (let k = 0; k < 11; k++) { const d = Math.floor(k * 0.45); r("#d4d8e4", 7 - d, 4 + k, 2, 1); r("#d4d8e4", 9 + d, 4 + k, 2, 1); }
      r("#333845", 6, 0, 4, 5); r("#e8c24a", 7, 1, 2, 3); r("#e07b2c", 12, 13, 2, 2); r("#333845", 1, 14, 2, 1);
    },
    radiergummi(r) { // rosa Block mit blauer Hülse
      r("#4a2430", 1, 4, 14, 9); r("#f09ab4", 2, 5, 7, 7); r("#3b6fc4", 9, 5, 5, 7); r("#ffffff", 3, 6, 3, 1); r("#c06484", 2, 11, 7, 1);
    },
    // Aktive Gegenstände (#42), Platzhalter bis es Bilder gibt (items/<name>.png)
    trillerpfeife(r) { // silberne Pfeife mit Mundstück und Loch, Schnur
      r("#333845", 1, 6, 14, 7); r("#c9ced8", 2, 7, 12, 5); r("#9aa2b4", 2, 10, 12, 2); r("#333845", 10, 4, 4, 4); r("#c9ced8", 11, 5, 2, 2); r("#14161c", 5, 8, 3, 2); r("#d9344a", 0, 3, 2, 3);
    },
    overheadprojektor(r) { // Kasten mit Glasplatte, Säule und Spiegelkopf
      r("#2a2d38", 1, 10, 14, 5); r("#8a8f9c", 2, 11, 12, 3); r("#f2d95c", 3, 9, 10, 1); r("#2a2d38", 7, 3, 2, 7); r("#2a2d38", 5, 1, 8, 3); r("#f2d95c", 6, 2, 5, 1);
    },
    hausmeisterschluessel(r) { // goldener Schlüssel mit Ring und Bart
      r("#4a3414", 1, 1, 7, 7); r("#d9a441", 2, 2, 5, 5); r("#4a3414", 3, 3, 3, 3); r("#4a3414", 7, 6, 8, 3); r("#d9a441", 7, 7, 7, 1); r("#d9a441", 11, 8, 2, 3); r("#d9a441", 14, 8, 1, 2);
    },
    klassenfoto(r) { // Bilderrahmen mit drei Köpfen
      r("#4a3414", 1, 2, 14, 12); r("#8fb5d9", 2, 3, 12, 10); r("#f0c8a0", 3, 5, 3, 3); r("#f0c8a0", 7, 4, 3, 3); r("#f0c8a0", 11, 5, 2, 3); r("#333845", 3, 8, 3, 4); r("#c0392b", 7, 7, 3, 5); r("#2e9e6b", 11, 8, 2, 4);
    },
    stoppuhr(r) { // runde Uhr mit Knopf, Zeigern und Rand
      r("#333845", 5, 0, 6, 2); r("#c9ced8", 7, 2, 2, 1); r("#333845", 3, 3, 10, 12); r("#f2f2f2", 4, 4, 8, 10); r("#5ac0a8", 4, 4, 8, 1); r("#14161c", 7, 5, 1, 4); r("#d9344a", 8, 8, 3, 1);
    },
    // Rollen-Gegenstände (#62), Code-Formen bis es Bilder gibt (items/<id>.png)
    rempelRolle(r) { // Schulterpolster mit Wucht-Strichen
      r("#333845", 4, 3, 9, 10); r("#c9503c", 5, 4, 7, 8); r("#e8806c", 6, 5, 3, 3); r("#f4f1e4", 0, 5, 3, 1); r("#f4f1e4", 1, 8, 3, 1); r("#f4f1e4", 0, 11, 3, 1);
    },
    knappeSache(r) { // Pfeil, der knapp an einem Kreis vorbeizischt, mit Blitz
      r("#333845", 2, 2, 9, 9); r("#e8c24a", 3, 3, 7, 7); r("#333845", 5, 5, 3, 3); r("#d9344a", 6, 6, 1, 1); r("#f4f1e4", 9, 11, 6, 1); r("#f4f1e4", 12, 9, 3, 1); r("#f4f1e4", 11, 13, 4, 1);
    },
    gleitsocken(r) { // Socke mit Gleitstrichen
      r("#333845", 4, 1, 6, 9); r("#8ad0f0", 5, 1, 4, 8); r("#333845", 4, 8, 11, 5); r("#f4f1e4", 5, 9, 9, 3); r("#8ad0f0", 5, 2, 4, 1); r("#8ad0f0", 5, 4, 4, 1); r("#c9ced8", 0, 10, 3, 1); r("#c9ced8", 1, 12, 3, 1);
    },
    pultKippen(r) { // umgefallener Tisch: Platte schräg, Beine ragen heraus
      r("#6e4c2a", 1, 7, 14, 7); r("#c99a62", 2, 8, 12, 5); r("#8f6538", 2, 12, 12, 2); r("#4a3414", 3, 2, 1, 6); r("#4a3414", 8, 2, 1, 6); r("#4a3414", 12, 2, 1, 6);
    },
    flurrennen(r) { // Sportschuh mit Tempostrichen
      r("#333845", 5, 4, 5, 7); r("#e8503c", 6, 4, 3, 6); r("#333845", 5, 9, 10, 4); r("#f4f1e4", 6, 10, 8, 2); r("#f6b73c", 0, 5, 4, 1); r("#f6b73c", 1, 8, 4, 1); r("#f6b73c", 0, 11, 4, 1);
    },
    // Bodenzonen (#61), Code-Formen bis es Bilder gibt (items/<id>.png)
    tintenfleck(r) { // blauer Klecks mit Spritzern
      r("#1c1f5e", 3, 5, 10, 7); r("#3b3fa8", 4, 4, 8, 9); r("#3b3fa8", 2, 7, 3, 3); r("#3b3fa8", 12, 6, 3, 3); r("#6a70e0", 6, 6, 3, 2); r("#3b3fa8", 7, 1, 2, 3); r("#3b3fa8", 1, 12, 2, 2);
    },
    bunsenbrenner(r) { // Fuß, Rohr und Flamme
      r("#333845", 3, 13, 10, 2); r("#8a8f9c", 7, 6, 2, 8); r("#c9ced8", 6, 5, 4, 2); r("#e8402a", 6, 1, 4, 5); r("#f6b73c", 7, 2, 2, 3); r("#fff4b0", 7, 3, 1, 1);
    },
    zirkelfalle(r) { // Zirkel mit Spitze, Kreis darunter
      r("#333845", 7, 0, 2, 3); r("#b8bcc8", 5, 3, 2, 10); r("#b8bcc8", 9, 3, 2, 10); r("#14161c", 5, 13, 1, 2); r("#d9344a", 10, 13, 1, 2); r("#d9344a", 1, 14, 14, 1); r("#d9344a", 1, 12, 1, 2); r("#d9344a", 14, 12, 1, 2);
    },
    kreidestaub(r) { // Kreidestück mit Staubwolke
      r("#f4f1e4", 6, 8, 4, 7); r("#c8c4b4", 6, 13, 4, 2); r("#f4f1e4", 2, 2, 4, 3); r("#d8d4c4", 7, 1, 4, 3); r("#f4f1e4", 11, 3, 3, 3); r("#d8d4c4", 3, 6, 3, 2); r("#f4f1e4", 11, 7, 3, 2);
    },
    // Aktive Gegenstände II (#60), Code-Formen bis es Bilder gibt (items/<id>.png)
    tintenstrahl(r) { // Tintenfüller mit Strahl
      r("#2a2f9a", 1, 7, 8, 3); r("#c9ced8", 9, 6, 3, 5); r("#333845", 12, 7, 2, 3); r("#3b3fa8", 14, 8, 2, 1); r("#6a70e0", 11, 3, 1, 3); r("#6a70e0", 10, 11, 1, 3); r("#1c1f5e", 2, 8, 6, 1);
    },
    tafelmagnet(r) { // Hufeisenmagnet, rot mit weißen Spitzen
      r("#c0392b", 2, 2, 4, 10); r("#c0392b", 10, 2, 4, 10); r("#c0392b", 4, 10, 8, 4); r("#f2f2f2", 2, 1, 4, 3); r("#f2f2f2", 10, 1, 4, 3); r("#8f2a1f", 6, 10, 4, 2);
    },
    kuehlakku(r) { // blauer Eisblock mit Glanz
      r("#4aa8d0", 2, 4, 12, 10); r("#8fd8f0", 3, 5, 10, 8); r("#e8f8ff", 4, 6, 3, 2); r("#4aa8d0", 6, 2, 4, 3); r("#8fd8f0", 5, 9, 6, 1);
    },
    strafarbeit(r) { // Heft mit Rotstift-Strich
      r("#f4f1e4", 3, 1, 10, 14); r("#d8d4c4", 3, 1, 1, 14); r("#8a8f9c", 5, 4, 6, 1); r("#8a8f9c", 5, 7, 6, 1); r("#d9344a", 5, 10, 7, 2); r("#8a8f9c", 5, 13, 4, 1);
    },
    versteckspiel(r) { // Pappkarton mit Sehschlitz
      r("#8a6a3c", 2, 4, 12, 11); r("#b08a52", 3, 5, 10, 9); r("#8a6a3c", 2, 3, 12, 2); r("#14161c", 5, 8, 6, 2); r("#f2f2f2", 6, 8, 1, 1); r("#f2f2f2", 9, 8, 1, 1);
    },
    // Aktive Gegenstände III (#68), Code-Formen bis es Bilder gibt (items/<id>.png)
    durchsage(r) { // Lautsprecher mit Schallwellen
      r("#333845", 2, 5, 4, 6); r("#8a8f9c", 5, 3, 4, 10); r("#e0d850", 10, 4, 1, 8); r("#e0d850", 12, 2, 1, 12); r("#e0d850", 14, 5, 1, 6);
    },
    stinkbombe(r) { // grüne Kugel mit Zündschnur und Dunst
      r("#2c4a1a", 4, 6, 8, 8); r("#8bc34a", 5, 6, 6, 8); r("#c5e88a", 6, 7, 2, 2); r("#6b4a2a", 7, 3, 2, 3); r("#f6b73c", 8, 1, 2, 2); r("#9bd35a", 1, 2, 3, 2); r("#9bd35a", 12, 3, 3, 2);
    },
    pappaufsteller(r) { // Pappfigur mit Standfuß
      r("#8a6a3a", 5, 1, 6, 12); r("#d9b57a", 6, 2, 4, 10); r("#f0c8a0", 6, 2, 4, 3); r("#333845", 6, 6, 4, 1); r("#8a6a3a", 3, 13, 10, 2);
    },
    aktenordner(r) { // aufrechter Ordner mit Rücken und Schild
      r("#1e3550", 3, 1, 10, 14); r("#4a78a8", 4, 2, 8, 12); r("#f4f1e4", 5, 4, 6, 4); r("#14161c", 6, 5, 4, 1); r("#c9ced8", 7, 10, 2, 2);
    },
    tischtennis(r) { // Automat mit Rohr und Ball
      r("#333845", 2, 7, 8, 7); r("#e8643c", 3, 8, 6, 5); r("#8a8f9c", 9, 5, 5, 3); r("#f4f1e4", 13, 3, 3, 3); r("#14161c", 3, 14, 2, 1); r("#14161c", 8, 14, 2, 1);
    },
    bueroklammerSchwarm(r) { // Glas mit Büroklammern
      r("#c9ced8", 3, 3, 10, 12); r("#2b3040", 4, 4, 8, 10); r("#b8c4d8", 5, 8, 3, 1); r("#b8c4d8", 8, 10, 3, 1); r("#b8c4d8", 6, 12, 3, 1); r("#8a8f9c", 4, 1, 8, 2); r("#b8c4d8", 9, 6, 2, 1);
    },
    taschenrechner(r) { // Gerät mit Anzeige und Tasten
      r("#2a2d38", 2, 1, 12, 14); r("#4a4f5c", 3, 2, 10, 12); r("#9ad4a0", 4, 3, 8, 3);
      for (const y of [8, 11]) for (const x of [4, 7, 10]) r("#d8dae0", x, y, 2, 2);
    },
    // Seltene Fundstücke (#40), vorläufige Bilder:
    feueralarm(r) { // roter Kasten mit Glocke und Schlagknopf
      r("#4a1410", 2, 1, 12, 14); r("#e8402a", 3, 2, 10, 12); r("#ffffff", 4, 3, 8, 2); r("#f2d95c", 6, 6, 4, 4); r("#8a6a14", 7, 7, 2, 2); r("#4a1410", 5, 12, 6, 1);
    },
    hitzefrei(r) { // Sonne mit Strahlen
      r("#f2a93b", 5, 5, 6, 6); r("#ffe27a", 6, 6, 4, 4);
      for (const [x, y] of [[7, 0], [7, 14], [0, 7], [14, 7], [2, 2], [12, 2], [2, 12], [12, 12]]) r("#f2a93b", x, y, 2, 2);
    },
    zeugnis(r) { // Urkunde mit Siegel
      r("#4a3a14", 2, 1, 12, 14); r("#f4ecd0", 3, 2, 10, 12); r("#8a8f9c", 4, 4, 8, 1); r("#8a8f9c", 4, 6, 6, 1); r("#8a8f9c", 4, 8, 8, 1); r("#d9344a", 9, 10, 4, 4); r("#f2d95c", 10, 11, 2, 2);
    },
    pausenklingel(r) { // goldene Glocke mit Klöppel
      r("#6a4e10", 4, 2, 8, 2); r("#6a4e10", 2, 4, 12, 8); r("#f2d95c", 3, 5, 10, 6); r("#ffffff", 4, 5, 2, 3); r("#6a4e10", 1, 11, 14, 2); r("#6a4e10", 6, 13, 4, 2);
    },
    notenpolster(r) { // blaues Kissen mit Eins
      r("#1c2f5c", 1, 3, 14, 10); r("#6fa8e8", 2, 4, 12, 8); r("#a8cdf5", 2, 4, 12, 2); r("#ffffff", 7, 6, 2, 5); r("#ffffff", 6, 7, 1, 2);
    },
    klassenbuch(r) { // grünes Buch mit Etikett und Herz
      r("#1c4a2c", 2, 1, 12, 14); r("#5aa469", 3, 2, 10, 12); r("#2c6a3c", 3, 2, 2, 12); r("#f4f1e4", 6, 4, 6, 3); r("#d9344a", 7, 9, 2, 2); r("#d9344a", 10, 9, 2, 2); r("#d9344a", 8, 11, 3, 2);
    },
    // Neue Upgrades (#39), vorläufige Bilder:
    kreide(r) { // weißes Kreidestück schräg, Staub daneben
      for (let k = 0; k < 9; k++) { r("#8a8676", 3 + k, 11 - k, 3, 3); r("#f4f1e4", 4 + k, 11 - k, 2, 2); }
      r("#cfcbbb", 1, 13, 1, 1); r("#cfcbbb", 3, 14, 1, 1); r("#cfcbbb", 13, 13, 1, 1);
    },
    gummiband(r) { // orangefarbener Ring
      r("#7a3a14", 3, 3, 10, 10); r("#e07b2c", 4, 2, 8, 12); r("#e07b2c", 2, 4, 12, 8); r("#7a3a14", 6, 6, 4, 4); r("#f4b070", 4, 4, 3, 1);
    },
    flummi(r) { // bunter Hüpfball mit Glanzpunkt
      r("#6b1a47", 3, 2, 10, 12); r("#6b1a47", 2, 4, 12, 8); r("#e04a9a", 4, 3, 8, 10); r("#e04a9a", 3, 5, 10, 6); r("#4ac0e0", 5, 9, 6, 3); r("#ffffff", 5, 4, 2, 2);
    },
    magnet(r) { // rot-weißer Hufeisenmagnet
      r("#2a2d38", 1, 2, 5, 12); r("#2a2d38", 10, 2, 5, 12); r("#2a2d38", 1, 10, 14, 4);
      r("#c43b3b", 2, 3, 3, 6); r("#c43b3b", 11, 3, 3, 6); r("#c43b3b", 2, 11, 12, 2); r("#e8e8f0", 2, 3, 3, 2); r("#e8e8f0", 11, 3, 3, 2);
    },
    heftumschlag(r) { // blauer Hefteinband mit Etikett
      r("#1c2f5c", 3, 1, 10, 14); r("#4a78c8", 4, 2, 8, 12); r("#2c4f96", 4, 2, 1, 12); r("#f4f1e4", 6, 5, 5, 4); r("#8a8f9c", 7, 6, 3, 1); r("#8a8f9c", 7, 8, 2, 1);
    },
  },
  // Vorläufige Bilder der Schätze (#43), 16×16 wie oben
  SCHATZ_BILDER: {
    dreifachlocher(r) { // Locher mit drei Löchern und Hebel
      r("#2a2d38", 1, 5, 14, 9); r("#8a8f9c", 2, 6, 12, 7); r("#c9ced8", 2, 6, 12, 2); r("#14161c", 4, 10, 2, 2); r("#14161c", 7, 10, 2, 2); r("#14161c", 10, 10, 2, 2); r("#d9344a", 3, 2, 10, 3);
    },
    navi(r) { // Papierflieger mit Peilkreis
      r("#1c4a5c", 1, 8, 14, 3); r("#3fb0c9", 2, 8, 12, 2); r("#e8f4f8", 6, 4, 6, 5); r("#8fd0e0", 7, 9, 4, 3); r("#d9344a", 12, 2, 2, 2);
    },
    gummischleuder(r) { // Astgabel mit Gummiband
      r("#4a2c12", 7, 8, 2, 7); r("#4a2c12", 3, 2, 2, 7); r("#4a2c12", 11, 2, 2, 7); r("#4a2c12", 4, 7, 8, 2); r("#e07b2c", 5, 3, 1, 5); r("#e07b2c", 10, 3, 1, 5); r("#e07b2c", 5, 7, 6, 1);
    },
    textmarker(r) { // gelber Textmarker mit Strich
      r("#4a4410", 2, 5, 11, 6); r("#f2e23c", 3, 6, 9, 4); r("#333845", 12, 6, 3, 4); r("#ffffff", 4, 7, 4, 1); r("#f2e23c", 1, 13, 14, 2);
    },
    kaugummi(r) { // rosa Kaugummiblase
      r("#8a2c5c", 4, 3, 8, 10); r("#8a2c5c", 3, 5, 10, 6); r("#f08ac0", 5, 4, 6, 8); r("#f08ac0", 4, 6, 8, 4); r("#ffffff", 5, 5, 2, 2);
    },
    brotdose(r) { // grüne Dose mit Deckel und Griff
      r("#1c4a1c", 1, 5, 14, 9); r("#6bbf6b", 2, 6, 12, 7); r("#3a8a3a", 2, 6, 12, 2); r("#e8e8f0", 6, 3, 4, 2); r("#f4d98c", 4, 9, 8, 2);
    },
    // Schutz und Geschoss-Abwehr (#58), Code-Formen bis es Bilder gibt (items/<id>.png)
    notfallknopf(r) { // roter Knopf auf gelb-schwarzem Sockel
      r("#2a2d38", 1, 9, 14, 6); r("#f2d95c", 2, 10, 3, 4); r("#f2d95c", 8, 10, 3, 4); r("#7a1410", 3, 4, 10, 6); r("#e0403c", 4, 3, 8, 6); r("#ff8a80", 5, 4, 3, 1);
    },
    schutzumschlag(r) { // durchsichtige Hülle mit Heft darin
      r("#1c2f5c", 2, 1, 12, 14); r("#a8cdf5", 3, 2, 10, 12); r("#6fa8e8", 3, 2, 1, 12); r("#f4f1e4", 5, 4, 7, 9); r("#8a8f9c", 6, 6, 5, 1); r("#8a8f9c", 6, 8, 5, 1); r("#ffffff", 11, 3, 2, 1);
    },
    alarmfolie(r) { // Folie mit Ausrufezeichen
      r("#6a4e10", 2, 1, 12, 14); r("#f8e8a0", 3, 2, 10, 12); r("#fff6d0", 3, 2, 3, 12); r("#d9344a", 7, 4, 2, 5); r("#d9344a", 7, 11, 2, 2);
    },
    linealParade(r) { // Lineal mit Pfeil, der zurückzeigt
      r("#4a3414", 1, 9, 14, 4); r("#c9a96a", 2, 9, 12, 3); r("#4a3414", 4, 9, 1, 2); r("#4a3414", 7, 9, 1, 2); r("#4a3414", 10, 9, 1, 2); r("#d9344a", 6, 3, 6, 2); r("#d9344a", 5, 4, 2, 2); r("#d9344a", 4, 5, 2, 1);
    },
    tafelschwamm(r) { // gelb-schwarzer Schwamm
      r("#2a2d38", 2, 5, 12, 8); r("#e8d84a", 3, 6, 10, 6); r("#333845", 3, 10, 10, 2); r("#c9b830", 5, 7, 2, 2); r("#c9b830", 9, 8, 2, 2);
    },
    stundenplan(r) { // Tabelle mit farbigen Feldern
      r("#333845", 1, 1, 14, 14); r("#f4f1e4", 2, 2, 12, 12); for (const x of [5, 9]) r("#8a8f9c", x, 2, 1, 12); for (const y of [6, 10]) r("#8a8f9c", 2, y, 12, 1);
      r("#d9344a", 3, 3, 2, 2); r("#3b6fc4", 6, 7, 3, 2); r("#2e9e6b", 10, 11, 3, 2);
    },
  },
  // Zeichnet das Ersatzbild zum Typ (oben links bei (x, y), Kantenlänge gr px); false, wenn es keins gibt.
  ersatzBild(ctx, typ, x, y, gr) {
    const bild = this.ERSATZ_BILDER[typ] || this.SCHATZ_BILDER[typ];
    if (!bild) return false;
    const k = gr / 16;
    bild((farbe, i, j, b, h) => { ctx.fillStyle = farbe; ctx.fillRect(Math.round(x + i * k), Math.round(y + j * k), Math.round(b * k), Math.round(h * k)); });
    return true;
  },

  // Das eigene Bild eines Gegenstands (ding-<typ>, #89), sonst das Ersatzbild; false, wenn es beides nicht gibt.
  dingBild(ctx, typ, x, y, gr) {
    const b = Bilder.holen("ding-" + typ);
    if (!b) return this.ersatzBild(ctx, typ, x, y, gr);
    ctx.drawImage(b, Math.round(x), Math.round(y), gr, gr);
    return true;
  },

  // Schein und Funken um ein seltenes Fundstück (#40); die Zeit kommt aus der Uhr (nur Darstellung, nicht im Kern).
  funkeln(ctx, p, farbe, id) {
    const t = Date.now() / 1000 + id;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 4);
    ctx.fillStyle = farbe;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 12, 30 + 4 * Math.sin(t * 4), 26 + 3 * Math.sin(t * 4), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    const film = Bilder.filmName && Bilder.filmName("funkeln", t * 1000, "funkeln-0");
    if (film) { const b = Bilder.holen(film); ctx.drawImage(b, Math.round(p.x - 30), Math.round(p.y - 44), b.width * 2, b.height * 2); ctx.restore(); return; }
    const funken = Bilder.holen("funkeln-" + Math.floor(t * 6) % 3); // drei Bilder im Wechsel (#89), an drei Stellen um das Fundstück
    if (funken) {
      for (const [dx, dy] of [[-30, -34], [6, -44], [2, -8]]) ctx.drawImage(funken, Math.round(p.x + dx), Math.round(p.y + dy), 32, 32);
      ctx.restore();
      return;
    }
    ctx.fillStyle = "#ffffff";
    for (let k = 0; k < 4; k++) {
      const w = t * 1.5 + k * 1.57, r = 22 + 6 * Math.sin(t * 3 + k);
      const x = Math.round(p.x + Math.cos(w) * r), y = Math.round(p.y - 12 + Math.sin(w) * r * 0.8), g = 2 + (Math.floor(t * 6 + k) % 2) * 2;
      ctx.fillRect(x - g / 2, y - 1, g, 2);
      ctx.fillRect(x - 1, y - g / 2, 2, g);
    }
    ctx.restore();
  },

  // Gegenstand: Schatten am Boden, das Bild (16×16, Mitte = Position) schwebt leicht auf und ab.
  // Ohne Bild: Raute in der Farbe des Gegenstands.
  gegenstand(ctx, d) {
    if (d.typ === "muenze") return this.muenze(ctx, d); // #45
    const typ = Kern.GEGENSTAENDE[d.typ] || Kern.AKTIVE[d.typ] || Kern.SELTENE[d.typ] || Kern.SCHAETZE[d.typ];
    const p = this.bildschirm(d.x, d.y);
    if (Kern.SELTENE[d.typ]) this.funkeln(ctx, p, typ.farbe, d.id); // seltenes Fundstück (#40): pulsierender Schein und Funken
    if (Kern.AKTIVE[d.typ] || Kern.SCHAETZE[d.typ]) { // aktiver Gegenstand (#42) und Schatz (#43): goldener Ring am Boden, damit er auffällt
      ctx.save();
      ctx.strokeStyle = "rgba(255, 214, 64, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 18, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const schweben = Math.round(Math.sin((Date.now() + d.id * 400) / 300) * 3); // nur Darstellung, nicht im Kern
    const hoehe = 14 + schweben;
    ctx.fillStyle = this.farben.schatten;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 12 - schweben, (12 - schweben) * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    const gr = 16 * this.SKALIERUNG;
    const kurz = typ.bild ? typ.bild.split("/")[1] : "", film = this.film(d.typ, d.id * 211, "ding-" + d.typ) || (!Bilder.holen("ding-" + d.typ) && ["herz", "xp"].includes(kurz) && this.film(kurz, d.id * 211));
    if (film && this.bild(ctx, film, p.x - gr / 2, p.y - hoehe - gr / 2)) return;
    if (this.bild(ctx, "ding-" + d.typ, p.x - gr / 2, p.y - hoehe - gr / 2)) { // eigenes Bild (Bilder.DING_BILDER); das Ersatzbild ist nur noch der Rückfall
      const schritt = Bewegung.glanzSchritt(this.jetzt, d.id);
      if (schritt !== null) this.glanz(ctx, "ding-" + d.typ, schritt, p.x - gr / 2, p.y - hoehe - gr / 2, gr);
      return;
    }
    if (this.ersatzBild(ctx, d.typ, p.x - gr / 2, p.y - hoehe - gr / 2, gr)) return;
    if (this.bild(ctx, typ.bild.split("/")[1], p.x - gr / 2, p.y - hoehe - gr / 2)) return;
    ctx.fillStyle = typ.farbe;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - hoehe - 14);
    ctx.lineTo(p.x + 12, p.y - hoehe);
    ctx.lineTo(p.x, p.y - hoehe + 14);
    ctx.lineTo(p.x - 12, p.y - hoehe);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },

  // Münze am Boden (#45): goldene Scheibe mit Schatten, schwebt leicht; ein höherer Wert ist größer (nur Darstellung).
  muenze(ctx, d) {
    const p = this.bildschirm(d.x, d.y);
    const r = 7 + Math.min(d.wert || 1, 10) * 0.7;
    const schweben = Math.round(Math.sin((Date.now() + d.id * 400) / 250) * 2);
    const y = p.y - 10 + schweben;
    ctx.save();
    ctx.fillStyle = this.farben.schatten;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const film = Bilder.filmName && Bilder.filmName("muenze", Date.now() + d.id * 90, "muenze-0"); // 16 Bilder mit sichtbarer Kante
    const bild = film ? Bilder.holen(film) : Bilder.holen("muenze-" + ((Math.floor(Date.now() / 130) + d.id) % 4 + 4) % 4); // Drehung in vier Bildern (nur Darstellung)
    if (bild) {
      const gr = bild.width * ((d.wert || 1) >= 5 ? 3 : 2); // nur ganze Vergrößerungen (scharf); wertvolle Münzen sind größer
      ctx.drawImage(bild, Math.round(p.x - gr / 2), Math.round(y - gr / 2), gr, gr);
      ctx.restore();
      return;
    }
    ctx.fillStyle = "#ffd640";
    ctx.strokeStyle = "#b8860b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#b8860b";
    ctx.font = "bold " + Math.round(r * 1.2) + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("M", p.x, y + 1);
    ctx.restore();
  },

  // Preisschild unter einer Ware im Kiosk (#45): Zahl mit Münzzeichen; reicht das Geld nicht, blinkt es rot (Zähler "blinkt" aus dem Kern).
  preisschild(ctx, d) {
    if (d.preis === undefined) return;
    const p = this.bildschirm(d.x, d.y);
    const rot = d.blinkt > 0 && Math.floor(d.blinkt / 4) % 2 === 0;
    ctx.save();
    ctx.font = Rahmen.schrift(20);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = String(d.preis);
    const breite = ctx.measureText(text).width + 46;
    ctx.fillStyle = rot ? "#d9302c" : "rgba(20, 22, 28, 0.88)";
    ctx.fillRect(p.x - breite / 2, p.y + 14, breite, 28);
    ctx.strokeStyle = rot ? "#ffffff" : "#ffd640";
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - breite / 2, p.y + 14, breite, 28); // Münzzeichen links, Preis rechts
    if (!this.bild(ctx, this.filmOder("preisschild", d.id * 170), p.x - breite / 2 - 2, p.y + 12)) { // Anhänger (#89), sonst eine Münze
      ctx.fillStyle = "#ffd640";
      ctx.beginPath();
      ctx.arc(p.x - breite / 2 + 17, p.y + 28, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b8860b";
      ctx.stroke();
    }
    ctx.fillStyle = rot ? "#ffffff" : "#ffd640";
    ctx.textAlign = "left";
    ctx.fillText(text, p.x - breite / 2 + 32, p.y + 29);
    ctx.restore();
  },

  // Warenplatz im Schulkiosk (#45): kleines Holzregal auf dem Boden; die Ware schwebt darüber (siehe `gegenstand`).
  regal(ctx, i, j) {
    const p = this.bildschirm(i + 0.5, j + 0.5);
    const tisch = Bilder.holen("warenplatz"), gr = 32 * this.SKALIERUNG;
    if (tisch) { ctx.drawImage(tisch, Math.round(p.x - gr / 2), Math.round(p.y + this.KACHEL_H / 2 - gr + 4), gr, gr); return; } // PR #91
    ctx.save();
    ctx.fillStyle = "#6b4a2b";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#a67c52";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 1, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e8d3a8";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  },


  // Podest im Schatzraum (#43): runder Steinsockel mit goldenem Rand auf dem Boden; der Gegenstand schwebt darüber (siehe `gegenstand`).
  podest(ctx, i, j) {
    const p = this.bildschirm(i + 0.5, j + 0.5);
    const bild = Bilder.holen("podest");
    if (bild) { // Bild 32×32: steht mit der Unterkante auf der Kachel
      const gr = bild.width * this.SKALIERUNG;
      ctx.drawImage(bild, Math.round(p.x - gr / 2), Math.round(p.y + this.KACHEL_H / 2 - gr), gr, gr);
      return;
    }
    ctx.save();
    ctx.fillStyle = "#5a5f70";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, 27, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8d93a6";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 1, 27, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffd640";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  },

  // Infobox zu Gegenständen in der Nähe einer lebenden Figur (Kiosk-Waren, Fundstücke, Boss-Drops, aktive Gegenstände, Schätze #43):
  // Name (fett), Wirkung (umbrochen) und bei Waren der Preis. Wird über allem gezeichnet und im Spielfeld gehalten (nur Anzeige).
  infoBoxen(ctx, zustand) {
    const g = this.groesse(zustand.raum);
    const messen = (t, px, fett) => { ctx.font = fett ? Rahmen.schrift(px) : px + "px sans-serif"; return ctx.measureText(t).width; };
    const feld = { links: 8, rechts: g.breite - 8, oben: 64, unten: g.hoehe - 8 };
    for (const d of Textpassen.naheGegenstaende(Kern, zustand.gegenstaende || [], zustand.spieler)) {
      const info = Textpassen.gegenstandInfo(Kern, d.typ);
      const preis = d.preis === undefined ? undefined : Kern.kioskPreisAnzeige(d.preis, zustand.spieler);
      const box = Textpassen.infoBox(info, preis, messen);
      const p = this.aufSchirm(d.x, d.y);
      const pl = Textpassen.infoPlatz(box, p.x, p.y, feld);
      const I = Textpassen.INFO;
      ctx.save();
      Rahmen.feld(ctx, Math.round(pl.x), Math.round(pl.y), Math.round(box.b), Math.round(box.h), { rand: "#ffca43", deckung: 0.96 });
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const mx = pl.x + box.b / 2;
      let y = pl.y + I.innen / 2 + 6;
      ctx.font = Rahmen.schrift(box.name.px);
      ctx.fillStyle = "#ffffff";
      box.name.zeilen.forEach((z, i) => ctx.fillText(z, mx, y + i * box.name.zeilenHoehe + box.name.zeilenHoehe / 2));
      y += box.nameH + 4;
      ctx.font = box.text.px + "px sans-serif";
      ctx.fillStyle = "#cfd3dc";
      box.text.zeilen.forEach((z, i) => ctx.fillText(z, mx, y + i * box.text.zeilenHoehe + box.text.zeilenHoehe / 2));
      y += box.textH;
      if (preis !== undefined) {
        ctx.font = Rahmen.schrift(20);
        ctx.fillStyle = "#ffd640";
        ctx.fillText("Preis: " + preis + " Münzen", mx, y + I.preisH / 2);
      }
      ctx.restore();
    }
  },

  // Treppe: Bild (Inhalt in den Bildzeilen 4 bis 27), sonst dunkle Stufen mit gelbem Pfeil nach unten.
  // Solange Gegner leben, ist sie abgedunkelt und mit einem Kreuz gesperrt; sonst pulsiert ein gelber Rahmen
  // (die Zeit kommt aus zustand.tick, nicht aus der Uhr).
  treppe(ctx, i, j, zustand) {
    const p = this.bildschirm(i, j);
    const gesperrt = !!(zustand && zustand.raum && zustand.raum.tuerenZu);
    const hoehe = 24 * this.SKALIERUNG; // sichtbare Höhe des Bildinhalts
    if (gesperrt && this.bild(ctx, "treppe-gesperrt", p.x, p.y, 4, 28)) return; // Schloss (#89)
    if (this.abgangLaeuft && this.bild(ctx, "treppe-leer", p.x, p.y, 4, 28)) return; // die Figur geht gerade hinunter: ohne Pfeil und Leuchtrahmen
    ctx.save();
    if (gesperrt) ctx.globalAlpha = 0.5;
    const ohnePfeil = !gesperrt && zustand && Math.floor((zustand.tick || 0) / 20) % 3 === 2; // frei: der Pfeil blinkt (#89)
    const film = !gesperrt && this.film("treppe"); // frei: der Pfeil wippt, Licht läuft die Stufen hinab
    if (!(film && this.bild(ctx, film, p.x, p.y, 4, 28)) && !(ohnePfeil && this.bild(ctx, "treppe-leer", p.x, p.y, 4, 28)) && !this.bild(ctx, "treppe", p.x, p.y, 4, 28)) {
      ctx.fillStyle = "#3a3f55";
      ctx.fillRect(p.x, p.y, this.KACHEL_B, this.KACHEL_H);
      ctx.fillStyle = "#222634";
      for (let k = 1; k < 5; k++) ctx.fillRect(p.x, p.y + k * (this.KACHEL_H / 5), this.KACHEL_B, 3);
      ctx.fillStyle = "#ffcf33";
      const mx = p.x + this.KACHEL_B / 2, my = p.y + this.KACHEL_H / 2;
      ctx.beginPath();
      ctx.moveTo(mx - 12, my - 8);
      ctx.lineTo(mx + 12, my - 8);
      ctx.lineTo(mx, my + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    if (gesperrt) {
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(p.x, p.y, this.KACHEL_B, hoehe);
      ctx.strokeStyle = "#e05050"; // rotes Kreuz = gesperrt
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x + 18, p.y + 8);
      ctx.lineTo(p.x + this.KACHEL_B - 18, p.y + hoehe - 8);
      ctx.moveTo(p.x + this.KACHEL_B - 18, p.y + 8);
      ctx.lineTo(p.x + 18, p.y + hoehe - 8);
      ctx.stroke();
    } else if (zustand) {
      const puls = 0.5 + 0.5 * Math.sin((zustand.tick || 0) / 60 * 2 * Math.PI * 1.5); // 1,5 Schwingungen pro Sekunde
      ctx.globalAlpha = 0.45 + 0.55 * puls;
      ctx.strokeStyle = "#ffe066";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#ffcf33";
      ctx.shadowBlur = 6 + 10 * puls;
      ctx.strokeRect(p.x + 1.5, p.y + 1.5, this.KACHEL_B - 3, hoehe - 3);
    }
    ctx.restore();
  },

  // === Treppe hinunter (#89, überarbeitet) ===
  // Der Kern wechselt das Stockwerk in dem Tick, in dem eine Figur auf die Treppe tritt. Die Anzeige zeigt danach noch das ALTE Stockwerk: Die Figur geht zur Treppe und
  // Stufe für Stufe hinunter (dieselbe Treppe in derselben Größe wie sonst), eine Kreisblende schließt sich. Erst dann erscheint das neue Stockwerk (Blende öffnet sich um die Figur).
  // Solange (abgangLaeuft) nimmt die Eingabe keine Bewegung an; der neue Startraum hat keine Gegner (stünde doch einer da, entfällt die Animation).
  ABGANG_DAUER: 58,
  ABGANG_AUF: 22, // Ticks, in denen sich die Blende im neuen Stockwerk öffnet (da läuft man schon)
  abgangLaeuft: false,
  // Liefert den Zustand, der jetzt gezeichnet wird: im Abgang der alte, sonst der echte
  abgangSchritt(zustand) {
    const alt = this.abgangAlt, tick = zustand.tick || 0, a = this.abgang, ruhe = (zustand.gegner || []).length === 0 && zustand.phase !== "titel";
    this.abgangAlt = zustand;
    this.abgangLaeuft = false;
    if (alt && alt.raum && ruhe && (alt.schule || 0) === (zustand.schule || 0) && zustand.ebene === alt.ebene - 1 && tick >= alt.tick && tick - alt.tick < 60) {
      const ort = this.treppenOrt(alt);
      if (ort) this.abgang = { alt, ort, seit: tick, schule: zustand.schule || 0, ebene: zustand.ebene };
    } else if (a && (!ruhe || tick < a.seit || tick >= a.seit + this.ABGANG_DAUER + this.ABGANG_AUF || (zustand.schule || 0) !== a.schule || zustand.ebene !== a.ebene)) this.abgang = null;
    const n = this.abgang;
    if (!n || tick - n.seit >= this.ABGANG_DAUER) return zustand;
    this.abgangLaeuft = true;
    return { ...n.alt, tick, phase: zustand.phase, meldung: zustand.meldung, gegner: [], geschosse: [], knalle: [] }; // die Meldung nennt schon das neue Stockwerk
  },
  // Treppe, auf der eine Figur steht (sonst die erste im Raum); { i, j } oder null
  treppenOrt(zustand) {
    const k = zustand.raum.kacheln;
    const s = zustand.spieler.find((f) => !f.raus && k[Math.floor(f.y)] && k[Math.floor(f.y)][Math.floor(f.x)] === "t");
    if (s) return { i: Math.floor(s.x), j: Math.floor(s.y) };
    const j = k.findIndex((zeile) => zeile.includes("t"));
    return j < 0 ? null : { i: k[j].indexOf("t"), j };
  },
  // Figur im Abgang: geht zur obersten Stufe, dann hinunter; vorn verdeckt das Geländer sie, unten wird es dunkel. Wer weit weg ist (Koop), blendet aus.
  abgangFigur(ctx, s, nr) {
    const a = this.abgang, alter = this.jetzt - a.seit - (nr || 0) * 5, p = this.bildschirm(a.ort.i, a.ort.j), hier = this.bildschirm(s.x, s.y), sk = this.SKALIERUNG;
    const weit = Math.hypot(s.x - a.ort.i - 0.5, s.y - a.ort.j - 0.5) > 3, hin = Bewegung.weich(alter / 12), u = Math.max(0, Math.min(1, (alter - 10) / 34));
    const x = weit ? hier.x : hier.x + (p.x + this.KACHEL_B / 2 - hier.x) * hin, oben = weit ? hier.y : hier.y + (p.y + 14 - hier.y) * hin;
    const stufe = u * 6, tief = weit ? 0 : (Math.floor(stufe) + Bewegung.weich((stufe % 1) * 1.7)) * 15; // Stufe für Stufe
    if (u >= 1 && !weit) return;
    const aussehen = s.aussehen || ((nr || 0) % 2 + 1), lauf = "-unten-" + (Math.floor(Math.max(0, alter) / 5) % 4);
    const name = ["spieler-" + aussehen + (s.rausch > 0 ? "-power" : "") + lauf, "spieler-" + aussehen + lauf].find((n) => Bilder.holen(n)), b = name && Bilder.holen(name);
    if (!b) return;
    const dunkel = typeof document === "undefined" || !document.createElement ? 0 : Math.round(Math.max(0, (u - 0.25) / 0.75) * 6) / 6;
    ctx.save();
    if (weit) ctx.globalAlpha *= Math.max(0, 1 - alter / 20);
    if (hin >= 1 && !weit) { ctx.beginPath(); ctx.rect(p.x, p.y - 80, this.KACHEL_B, 80 + 38); ctx.clip(); } // bis zum vorderen Geländer
    else { ctx.fillStyle = this.farben.schatten; ctx.beginPath(); ctx.ellipse(x, oben, 20, 13, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.drawImage(dunkel ? this.eliteFlaeche(name + "|treppe" + dunkel, b, "#241c32", dunkel * 0.8, false) : b, Math.round(x - 16 * sk), Math.round(oben + tief - 32 * sk + this.FIGUR_FUSS * sk), 32 * sk, 32 * sk);
    ctx.restore();
  },
  // Kreisblende, über der Spielwelt und unter dem HUD (ctx steht fest am Bildschirm)
  abgangBlende(ctx, zustand) {
    const a = this.abgang;
    if (!a) return;
    const alter = this.jetzt - a.seit, zu = alter < this.ABGANG_DAUER, g = this.groesse(zustand.raum), v = this.versatz, ruhig = this.ruhig();
    let mx, my;
    if (zu) { const p = this.bildschirm(a.ort.i, a.ort.j); mx = p.x + this.KACHEL_B / 2 - v.x; my = p.y + 12 - v.y; }
    else { const s = zustand.spieler.find((f) => !f.raus) || zustand.spieler[0], p = this.bildschirm(s.x, s.y); mx = p.x - v.x; my = p.y - 24 - v.y; }
    const u = zu ? Bewegung.weich((alter - 30) / (this.ABGANG_DAUER - 34)) : 1 - Bewegung.weich((alter - this.ABGANG_DAUER) / this.ABGANG_AUF); // 0 offen, 1 zu
    if (u <= 0) return;
    ctx.save();
    ctx.fillStyle = "#0b0a12";
    if (ruhig) { ctx.globalAlpha = u; ctx.fillRect(0, 0, g.breite, g.hoehe); } // „Weniger Bewegung“: nur abblenden
    else {
      const weit = Math.hypot(Math.max(mx, g.breite - mx), Math.max(my, g.hoehe - my));
      ctx.beginPath();
      ctx.rect(0, 0, g.breite, g.hoehe);
      ctx.arc(mx, my, Math.max(0, weit * (1 - u)), 0, Math.PI * 2, true);
      ctx.fill("evenodd");
    }
    ctx.restore();
  },

  // Name der Ebene fürs HUD: 2 = "2. OG", 1 = "1. OG", 0 = "EG".
  ebenenName(ebene) {
    return Kern.ebenenName(ebene);
  },


  // Steht eine Figur oder ein Gegner (Bildschirmposition, mit Spielraum für Körper und Kopf) unter dem Feld (x0, y0, b, h)?
  figurUnter(zustand, x0, y0, b, h) {
    return [...zustand.spieler, ...(zustand.gegner || [])].some((e) => {
      const p = this.aufSchirm(e.x, e.y);
      return p.x > x0 - 30 && p.x < x0 + b + 30 && p.y > y0 - 10 && p.y < y0 + h + 60;
    });
  },

  // Mini-Karte oben rechts: besuchte Räume hell, der aktuelle hervorgehoben (gelb), Nachbarn hinter einer Tür
  // eines besuchten Raums nur angedeutet (dunkel, noch unbekannt), Verbindungen als Striche dazwischen.
  // Klein und halbtransparent, damit sie das Spielfeld kaum verdeckt; steht eine Figur oder ein Gegner darunter,
  // wird sie fast ganz ausgeblendet. Die Daten kommen aus dem Kern (stockwerk.raeume[].gitter und .besucht,
  // Kern.tuerSeiten für die Seiten mit Tür).
  minikarte(ctx, zustand) {
    const st = zustand.stockwerk;
    if (!st || st.raeume.length < 2) return;
    const B = 24, H = 16, LUECKE = 4, RAND = 4, ABSTAND_PANEL = 4; // Größe eines Raums, Abstand, Polster und Rand zur Leinwand in px
    const DELTA = { N: [0, -1], O: [1, 0], S: [0, 1], W: [-1, 0] };
    const raumAn = (x, y) => st.raeume.findIndex((r) => r.gitter.x === x && r.gitter.y === y);
    // sichtbar: besucht oder Nachbar (durch eine Tür) eines besuchten Raums
    const sichtbar = new Set();
    const striche = [];
    const plan = zustand.spieler.some((s) => s.plan > 0 && s.herzen > 0); // Schulplan (#66): alle Räume mit Raumart, auch unbesuchte
    st.raeume.forEach((r, nr) => {
      if (!r.besucht && !plan) return;
      sichtbar.add(nr);
      for (const seite of Kern.tuerSeiten(r.kacheln)) {
        const nb = raumAn(r.gitter.x + DELTA[seite][0], r.gitter.y + DELTA[seite][1]);
        if (nb < 0) continue;
        sichtbar.add(nb);
        striche.push([nr, nb]);
      }
    });
    const orte = [...sichtbar].map((nr) => st.raeume[nr].gitter);
    const minX = Math.min(...orte.map((o) => o.x)), maxX = Math.max(...orte.map((o) => o.x));
    const minY = Math.min(...orte.map((o) => o.y)), maxY = Math.max(...orte.map((o) => o.y));
    const breite = (maxX - minX + 1) * (B + LUECKE) - LUECKE + 2 * RAND;
    const hoehe = (maxY - minY + 1) * (H + LUECKE) - LUECKE + 2 * RAND;
    const g = this.groesse(zustand.raum);
    const x0 = g.breite - breite - ABSTAND_PANEL, y0 = ABSTAND_PANEL; // Panel oben rechts
    const platz = (gitter) => ({ x: x0 + RAND + (gitter.x - minX) * (B + LUECKE), y: y0 + RAND + (gitter.y - minY) * (H + LUECKE) });
    const unterKarte = this.figurUnter(zustand, x0, y0, breite, hoehe);
    ctx.save();
    ctx.globalAlpha = unterKarte ? 0.25 : 0.92;
    Rahmen.feld(ctx, x0, y0, breite, hoehe);
    ctx.strokeStyle = "#cfd2d8";
    ctx.lineWidth = 2;
    for (const [a, b] of striche) { // Verbindungen: von Mitte zu Mitte, unter den Räumen
      const pa = platz(st.raeume[a].gitter), pb = platz(st.raeume[b].gitter);
      ctx.beginPath();
      ctx.moveTo(pa.x + B / 2, pa.y + H / 2);
      ctx.lineTo(pb.x + B / 2, pb.y + H / 2);
      ctx.stroke();
    }
    for (const nr of sichtbar) {
      const r = st.raeume[nr];
      const p = platz(r.gitter);
      ctx.fillStyle = r.besucht ? "#e8e4d4" : "#2b2e38";
      ctx.fillRect(p.x, p.y, B, H);
      ctx.strokeStyle = r.besucht ? "#8a8576" : "#7d818f";
      ctx.lineWidth = 1.5;
      if (!r.besucht) ctx.setLineDash([3, 2]);
      ctx.strokeRect(p.x + 0.75, p.y + 0.75, B - 1.5, H - 1.5);
      ctx.setLineDash([]);
      if (nr === st.aktuell) { // aktueller Raum: gelb gefüllt mit weißem Rahmen
        ctx.fillStyle = "#ffcf33";
        ctx.fillRect(p.x, p.y, B, H);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x - 1, p.y - 1, B + 2, H + 2);
      }
      if (r.typ === "schatz") { // Schatzraum "★" (#43), sobald er auf der Karte steht (besucht oder Nachbar eines besuchten Raums)
        ctx.fillStyle = nr === st.aktuell ? "#7a4a00" : "#c98a00";
        ctx.font = Rahmen.schrift(20);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u2605", p.x + B / 2, p.y + H / 2 + 1);
      }
      if (r.typ === "kiosk") { // Schulkiosk "€" (#45), sobald er auf der Karte steht
        ctx.fillStyle = nr === st.aktuell ? "#1a5c2a" : "#2e8b57";
        ctx.font = Rahmen.schrift(20);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u20AC", p.x + B / 2, p.y + H / 2 + 1);
      }
      if (r.typ === "ausgang") { // Endgegner: Totenkopf (#87), sobald sein Raum auf der Karte steht (die Bosstür verrät ihn ohnehin)
        if (nr !== st.aktuell) { ctx.fillStyle = "#7a1424"; ctx.fillRect(p.x + 1.5, p.y + 1.5, B - 3, H - 3); }
        this.bossSchaedel(ctx, p.x + B / 2, p.y + H / 2 + 1.5, 6.5, "#ff5a30");
      }
      if ((r.besucht || plan) && r.typ === "treppe") { // Treppenraum "▼" (erst, wenn besucht)
        ctx.fillStyle = "#1a5c8a";
        ctx.font = Rahmen.schrift(20);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u25BC", p.x + B / 2, p.y + H / 2 + 1);
      }
    }
    ctx.restore();
  },

  // Einblendung beim Aufheben ("Turnschuh: schneller laufen"): oben mittig, blendet am Ende aus.
  gegenstandsMeldung(ctx, zustand) {
    const m = zustand.meldung;
    if (!m || (/^Endgegner/.test(m.text) && this.auftritt && (zustand.tick || 0) - this.auftritt.seit < this.AUFTRITT_DAUER)) return; // der Auftritt sagt es schon
    const g = this.groesse(zustand.raum);
    if (m.gross) { // seltenes Fundstück (#40): große Einblendung mittig, in der Farbe des Fundstücks
      const d = Kern.SELTENE[m.typ];
      const f = d ? d.farbe : "#ffffff";
      ctx.save();
      ctx.globalAlpha = Math.min(1, m.ticksRest / 30);
      ctx.fillStyle = "rgba(0,0,0,0.72)";
      ctx.fillRect(0, g.hoehe / 2 - 90, g.breite, 160);
      ctx.fillStyle = f;
      ctx.fillRect(0, g.hoehe / 2 - 90, g.breite, 6);
      ctx.fillRect(0, g.hoehe / 2 + 64, g.breite, 6);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      this.textKasten(ctx, m.text, { x: g.breite / 2, y: g.hoehe / 2 - 72, b: g.breite - 80, h: 84, max: 72, min: 28, fett: true, mittig: true, farbe: f });
      this.textKasten(ctx, m.unter || "", { x: g.breite / 2, y: g.hoehe / 2 + 16, b: g.breite - 80, h: 40, max: 32, min: 16, fett: true, mittig: true });
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = Math.min(1, m.ticksRest / 20);
    const messen = (t, px) => { ctx.font = Rahmen.schrift(px); return ctx.measureText(t).width; };
    const r = Textpassen.einpassen(m.text, { breite: g.breite - 120, hoehe: 2 * Math.round(30 * Textpassen.ZEILENFAKTOR), max: 30, min: 20, fett: true, messen }); // lange Texte: umbrechen, nötigenfalls kleiner
    const breite = Math.max(...r.zeilen.map((z) => messen(z, r.px, true))) + 40, hoehe = r.zeilen.length * r.zeilenHoehe + 14;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    Rahmen.feld(ctx, Math.round((g.breite - breite) / 4) * 2, 10, Math.round(breite / 2) * 2, Math.round(hoehe / 2) * 2, { rand: "#ffca43", deckung: 0.88 });
    ctx.fillStyle = "#ffffff";
    ctx.font = Rahmen.schrift(r.px);
    r.zeilen.forEach((z, i) => ctx.fillText(z, g.breite / 2, 10 + 8 + i * r.zeilenHoehe + r.zeilenHoehe / 2));
    if (m.text.startsWith("Synergie")) { // Bild der Synergie links daneben (#89)
      const id = Object.keys(Kern.SYNERGIEN).find((s) => Kern.SYNERGIEN[s].bild && m.text.includes(Kern.SYNERGIEN[s].name)), b = id && Bilder.holen("syn-" + id);
      if (b) {
        Rahmen.feld(ctx, Math.round((g.breite - breite) / 4) * 2 - 48, 10, 42, 42, { rand: "#ffca43" });
        ctx.drawImage(b, Math.round((g.breite - breite) / 4) * 2 - 43, 11 + Math.round((Math.max(40, hoehe) - 32) / 2), 32, 32);
      }
    }
    ctx.restore();
  },

  // === Anzeigen im Spiel (#115): klein und ohne Kasten auf den Wandstreifen (oben 64 px, unten 32 px), damit das Spielfeld frei bleibt ===
  // Blass, wenn eine Figur oder ein Gegner wirklich darunter steht (x0 bis x1, Füße zwischen oben und unten).
  anzeigeDeckung(zustand, x0, x1, oben, unten) {
    if (!zustand || !this.aufSchirm) return 1;
    return [...(zustand.spieler || []), ...(zustand.gegner || [])].some((e) => { const p = this.aufSchirm(e.x, e.y); return p.x > x0 - 20 && p.x < x1 + 20 && p.y > oben && p.y < unten; }) ? 0.35 : 1;
  },
  // Schrift ohne Kasten: dunkler Umriss, auf jeder Wand lesbar. Liefert die Breite.
  freieSchrift(ctx, text, x, y, farbe) {
    ctx.save();
    ctx.font = Rahmen.schrift(20);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.lineJoin = "round"; ctx.lineWidth = 5; ctx.strokeStyle = "#241c32";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = farbe || "#ffffff";
    ctx.fillText(text, x, y);
    const breite = ctx.measureText(text).width;
    ctx.restore();
    return breite;
  },
  // Abstand von Herz zu Herz: 28 px, bei vielen Herzen rücken sie zusammen (die Reihe bleibt höchstens 300 px lang).
  herzAbstand(s) { return Math.min(28, Math.floor(300 / Math.max(1, s.herzenMax + (s.schutz || 0)))); },
  herzenEnde(s) { return 2 + (s.herzenMax + (s.schutz || 0)) * this.herzAbstand(s) + 8; },

  // Herzen oben links: volle Herzen, dahinter leere bis zum Höchstwert.
  herzen(ctx, s, zustand) {
    if (!s || s.herzenMax === undefined) return;
    const schritt = this.herzAbstand(s), oben = 2;
    ctx.save();
    ctx.globalAlpha = this.anzeigeDeckung(zustand, 0, this.herzenEnde(s), 0, 84);
    const m = this.herzMerker || (this.herzMerker = { herzen: s.herzen, seit: -1e9, von: 0 });
    if (s.herzen < m.herzen) { m.seit = this.jetzt; m.von = m.herzen; } // eben ein Herz verloren: es bekommt einen Riss und splittert
    else if (this.jetzt < m.seit) m.seit = -1e9; // neuer Durchgang
    m.herzen = s.herzen;
    const bruch = (this.jetzt - m.seit) / 50;
    for (let k = 0; k < s.herzenMax; k++) {
      const voll = k + 1 <= s.herzen, halb = !voll && k < s.herzen; // halbes Herz (#83: im Easy Mode kostet ein Treffer ein halbes)
      const x = 2 + k * schritt;
      if (halb) {
        if (this.bild(ctx, this.filmOder("herz-halb"), x, oben)) continue; // PR #91
        if (!this.bild(ctx, "herz-leer", x, oben)) { ctx.fillStyle = "#4a3a52"; ctx.beginPath(); ctx.arc(x + 16, oben + 16, 14, 0, Math.PI * 2); ctx.fill(); }
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, 0, 8 * this.SKALIERUNG, 16 * this.SKALIERUNG + 8); // linke Hälfte voll
        ctx.clip();
        if (!this.bild(ctx, "herz", x, oben)) { ctx.fillStyle = "#d9344a"; ctx.beginPath(); ctx.arc(x + 16, oben + 16, 14, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
        continue;
      }
      const riss = !voll && bruch >= 0 && bruch < 1 && k < m.von && Bilder.filmBild ? Bilder.filmBild("herz-leer", Bilder.filmAnteil("herz-leer", bruch), "herz-leer") : null;
      const name = voll ? "herz" : riss || "herz-leer";
      if (this.bild(ctx, name, x, oben)) continue;
      ctx.fillStyle = voll ? "#d9344a" : "#4a3a52";
      ctx.beginPath();
      ctx.arc(x + 16, oben + 16, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Schutzpunkte (Federmäppchen, #65) getrennt von den Herzen: blaue Schilde hinter der Herzreihe
    for (let k = 0; k < (s.schutz || 0); k++) {
      const x = 4 + (s.herzenMax + k) * schritt, y = oben + 2;
      ctx.fillStyle = "#4a86d8";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 24, y);
      ctx.lineTo(x + 24, y + 14);
      ctx.quadraticCurveTo(x + 24, y + 26, x + 12, y + 30);
      ctx.quadraticCurveTo(x, y + 26, x, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },

  // Koop (#92): die Mitspieler für die kleine Anzeige: alle außer mir.
  partnerListe(zustand, meine) {
    return zustand.spieler.map((s, nr) => ({ nr, herzen: s.herzen, herzenMax: s.herzenMax, amBoden: s.herzen <= 0 })).filter((p) => p.nr !== meine && !zustand.spieler[p.nr].raus);
  },
  // Je Mitspieler ein schmales Schild am linken Rand auf der Wand: "P2" in der Farbe der Figur, ein Herz und die Zahl der Herzen; am Boden: rot mit leerem Herz.
  PARTNER_OBEN: 66,
  partnerHerzen(ctx, zustand, meine) {
    if (zustand.phase === "titel") return;
    this.partnerListe(zustand, meine).forEach((p, k) => {
      const y = this.PARTNER_OBEN + k * 24, farbe = this.FIGUR_FARBEN[p.nr] || "#ffffff", zahl = String(p.herzen);
      ctx.save();
      ctx.font = Rahmen.schrift(20);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const breite = Math.max(60, 52 + ctx.measureText(zahl).width);
      ctx.globalAlpha = this.anzeigeDeckung(zustand, 0, breite, y, y + 70);
      Rahmen.feld(ctx, 2, y, breite, 20, p.amBoden ? { farbe: "#7a1424", rand: "#e64b42" } : {});
      ctx.fillStyle = farbe;
      ctx.fillText("P" + (p.nr + 1), 6, y + 11);
      const b = Bilder.holen(p.amBoden ? "herz-leer" : "herz");
      if (b) ctx.drawImage(b, 31, y + 2, 16, 16);
      else { ctx.fillStyle = "#d9344a"; ctx.fillRect(33, y + 5, 12, 10); }
      ctx.fillStyle = "#ffffff";
      ctx.fillText(zahl, 49, y + 11);
      ctx.restore();
    });
  },

  // Zweite Zeile auf der Wand: schmaler Erfahrungsbalken bis zur nächsten Stufe, Stufe, Schnuller im Easy Mode (#83), im Boss Rush (#96) Kampf und Uhr.
  // Daneben der Ort ("Schule 2 · 1. OG – Kunst"), aber nur kurz beim Betreten und in der Pause; darüber hinter den Herzen eine laufende Wirkung (#59).
  ORT_DAUER: 240,
  erfahrungsleiste(ctx, s, zustand) {
    if (!s || s.stufe === undefined || (zustand && zustand.phase === "titel")) return;
    const y = 40, breite = 96;
    ctx.save();
    ctx.globalAlpha = this.anzeigeDeckung(zustand, 0, 180, 0, 84);
    Rahmen.balken(ctx, 6, y, breite, 8, s.erfahrung / Kern.schwelle(s.stufe), "#32bed2");
    let x = 6 + breite + 8;
    x += this.freieSchrift(ctx, "Stufe " + s.stufe, x, y + 5) + 12;
    if (zustand && zustand.modus === "easy") { if (!this.geschossBild(ctx, this.filmOder("hud-schnuller"), x + 10, y + 4, 18)) this.babyForm(ctx, "schnuller", x, y - 7, 0.75); x += 30; }
    const rush = zustand && zustand.bossRush;
    if (rush) this.freieSchrift(ctx, "Kampf " + (rush.nr + 1) + "/" + Kern.SCHULEN.length + " \u00B7 " + this.zeitText(rush.ticks), x, y + 5, "#ffca43");
    ctx.restore();
    const wirkung = this.wirkungsText(s), hx = this.herzenEnde(s) + 8;
    if (wirkung) this.freieSchrift(ctx, wirkung, hx, 19, (s.crash || 0) > 0 ? "#ff8a78" : "#ffd640");
    if (zustand && !rush) this.ortsHinweis(ctx, zustand, x, y + 5);
  },
  // Laufende Wirkung (#59): Energie, Crash = Wurf gesperrt, Mehrschaden, Trommel
  wirkungsText(s) {
    const sek = (n) => Math.ceil(n / Kern.TICKS_PRO_SEKUNDE) + " s";
    return (s.crash || 0) > 0 ? "Wurf gesperrt " + sek(s.crash) : (s.energie || 0) > 0 ? "Energie " + sek(s.energie) : (s.extra || 0) > 0 ? "Mehrschaden +" + s.extra : s.trommel ? "Lostrommel bereit" : "";
  },
  ortsHinweis(ctx, zustand, x, y) {
    if (zustand.ebene === undefined) return;
    const st = zustand.stockwerk; // nur in einem Stockwerk mit Treppe oder im Erdgeschoss (nicht im Musterraum oder im festen Mini-Stockwerk)
    if (zustand.ebene > 0 && !(st && st.raeume.some((r) => r.kacheln.some((zeile) => zeile.includes("t"))))) return;
    if ((zustand.gegner || []).some((e) => Kern.GEGNERTYPEN[e.typ].balkenOben)) return; // dort liegt der Lebensbalken, den Namen sagt der Auftritt
    const ort = (zustand.schule || 0) + "|" + zustand.ebene, t = zustand.tick || 0;
    if (!this.ortMerker || this.ortMerker.ort !== ort || t < this.ortMerker.seit) this.ortMerker = { ort, seit: t };
    const alter = t - this.ortMerker.seit, pause = zustand.phase === "pause";
    if (!pause && alter >= this.ORT_DAUER) return;
    const thema = this.themaVon(zustand);
    ctx.save();
    ctx.globalAlpha = pause ? 1 : Math.min(1, (this.ORT_DAUER - alter) / 40);
    if (thema) { ctx.fillStyle = "#241c32"; ctx.fillRect(x, y - 11, 8, 20); ctx.fillStyle = thema.farben.akzent; ctx.fillRect(x + 2, y - 9, 4, 16); }
    this.freieSchrift(ctx, Kern.ortText(zustand), x + 14, y, "#fff0c1");
    ctx.restore();
  },


  // Wirkung der aktiven Fähigkeiten (#42), nur Darstellung, Zeit aus dem Zustand: Schockwelle (wachsender Ring), Lichtkegel des Projektors,
  // Blitz für Foto und Schlüssel, geblendete Gegner (gelber Ring) und ein blauer Rand, solange die Stoppuhr läuft.
  aktivWirkung(ctx, zustand) {
    for (const s of zustand.spieler) {
      const z = s.zeigen, d = z && Kern.AKTIVE[z.typ];
      if (!d) continue;
      const fortschritt = 1 - z.rest / Kern.ZEIGEN_DAUER;
      const p = this.bildschirm(s.x, s.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - fortschritt);
      const film = d.effekt === "schockwelle" && Bilder.filmBild && Bilder.filmBild("schockwelle", Bilder.filmAnteil("schockwelle", fortschritt), "schockwelle-0");
      const welle = d.effekt === "schockwelle" && !film && Bilder.holen("schockwelle-" + Math.min(4, Math.floor(fortschritt * 5)));
      if (film) { // zwölf Bilder: schnell los, sanft auslaufend; der Ring endet bei 34 von 36 Bildpunkten, genau in der Weite der Pfeife
        const w = (d.weite * this.KACHEL_B * 36) / 34, h = (d.weite * this.KACHEL_H * 36) / 34;
        ctx.globalAlpha = 1;
        ctx.drawImage(Bilder.holen(film), p.x - w, p.y - h, 2 * w, 2 * h);
      } else if (welle) { // fünf Bilder (#89): der Ring wächst bis zum Bildrand, der liegt genau in der Weite der Pfeife
        ctx.globalAlpha = Math.max(0.25, 1 - 0.7 * fortschritt);
        ctx.drawImage(welle, p.x - d.weite * this.KACHEL_B, p.y - d.weite * this.KACHEL_H, 2 * d.weite * this.KACHEL_B, 2 * d.weite * this.KACHEL_H);
      } else if (d.effekt === "schockwelle") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 8 * (1 - fortschritt) + 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, d.weite * fortschritt * this.KACHEL_B, d.weite * fortschritt * this.KACHEL_H, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (d.effekt === "blenden") {
        const w = d.weite, q = Math.SQRT1_2;
        const a = { x: (z.rx - z.ry) * q, y: (z.rx + z.ry) * q }, b = { x: (z.rx + z.ry) * q, y: (z.ry - z.rx) * q }; // Richtung um ±45° gedreht
        ctx.fillStyle = "rgba(255, 240, 150, 0.55)";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + a.x * w * this.KACHEL_B, p.y + a.y * w * this.KACHEL_H);
        ctx.lineTo(p.x + b.x * w * this.KACHEL_B, p.y + b.y * w * this.KACHEL_H);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = d.farbe;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, (0.6 + 1.2 * fortschritt) * this.KACHEL_B, (0.6 + 1.2 * fortschritt) * this.KACHEL_H, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const e of zustand.gegner) { // Schätze (#43): markiert (gelbgrüner Ring, Textmarker) oder festgeklebt (rosa Ring, Kaugummi)
      if (!(e.markiert > 0) && !(e.klebt > 0) && !(e.haftet > 0) && !(e.team > 0)) continue;
      const p = this.bildschirm(e.x, e.y);
      ctx.save();
      ctx.strokeStyle = e.team > 0 ? "rgba(90, 164, 224, 0.95)" : e.markiert > 0 ? "rgba(200, 240, 40, 0.95)" : "rgba(240, 138, 192, 0.95)"; // Verbündeter (Klassensprecher, #69): blauer Ring
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 0.45 * this.KACHEL_B, 0.45 * this.KACHEL_H, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const e of zustand.gegner) { // brennt (Bunsenbrenner, #61): flackernde Flamme über dem Gegner; steht fest (Zirkelfalle): dunkler Ring
      if (!(e.brennt > 0) && !(e.fest > 0)) continue;
      const p = this.bildschirm(e.x, e.y);
      ctx.save();
      if (e.brennt > 0) {
        const fl = 1 + 0.25 * Math.sin(this.jetzt * 0.9 + e.id);
        ctx.fillStyle = "rgba(232, 64, 42, 0.9)";
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 30, 9 * fl, 14 * fl, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(246, 183, 60, 0.95)";
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 28, 5 * fl, 8 * fl, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (e.fest > 0) {
        if (e.klebt > 0) { // #67: Klebepfütze: rosa Kaugummi-Lache unter dem festgeklebten Gegner
          ctx.fillStyle = "rgba(240, 138, 192, 0.6)";
          ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 0.55 * this.KACHEL_B, 0.3 * this.KACHEL_H, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = "rgba(42, 45, 56, 0.95)";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.5 * this.KACHEL_B, 0.5 * this.KACHEL_H, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    for (const e of zustand.gegner) { // Aktive II (#60): gefroren = hellblauer Eisblock, gezogen = violetter Ring, auf der Flucht = grüner Ring, wirr = grauer Ring
      const eis = e.gefroren > 0, ring = e.zug ? "rgba(170, 90, 230, 0.9)" : e.flieht > 0 ? "rgba(90, 200, 110, 0.9)" : e.wirr ? "rgba(190, 190, 200, 0.9)" : null;
      if (!eis && !ring) continue;
      const p = this.bildschirm(e.x, e.y);
      ctx.save();
      if (eis) {
        ctx.fillStyle = "rgba(143, 216, 240, 0.55)";
        ctx.strokeStyle = "rgba(232, 248, 255, 0.95)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.rect(p.x - 16, p.y - 38, 32, 40); ctx.fill(); ctx.stroke();
        if (e.eis > 0) { // Eisfarbe (#70): gefärbtes Eis, Tintenblau mit Rand in Textmarker-Gelb
          ctx.fillStyle = "rgba(60, 90, 230, 0.35)";
          ctx.strokeStyle = "rgba(240, 230, 80, 0.95)";
          ctx.beginPath(); ctx.rect(p.x - 16, p.y - 38, 32, 40); ctx.fill(); ctx.stroke();
        }
      } else {
        ctx.strokeStyle = ring;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.5 * this.KACHEL_B, 0.5 * this.KACHEL_H, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    for (const e of zustand.gegner) { // Wirbel-Schwamm (#70): Wirbel am Stapelpunkt (zwei gegenläufige Bögen, drehen sich mit dem Tick)
      if (!(e.zug && e.zug.wirbel)) continue;
      const p = this.bildschirm(e.zug.x, e.zug.y), w = (zustand.tick || 0) * 0.15;
      ctx.save();
      ctx.strokeStyle = "rgba(232, 216, 74, 0.85)";
      ctx.lineWidth = 3;
      for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.5 * this.KACHEL_B, 0.5 * this.KACHEL_H, 0, w + k * Math.PI, w + k * Math.PI + 2.2); ctx.stroke(); }
      ctx.restore();
    }
    for (const e of zustand.gegner) { // geblendet: gelber Ring am Boden
      if (!(e.geblendet > 0)) continue;
      const p = this.bildschirm(e.x, e.y);
      ctx.save();
      ctx.strokeStyle = "rgba(255, 230, 90, 0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 0.5 * this.KACHEL_B, 0.5 * this.KACHEL_H, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  },

  // Stoppuhr läuft (#42): blauer Rand um den Bildschirm
  zeitlupeRand(ctx, zustand) {
    if (!((zustand.zeitlupe || 0) > 0)) return;
    const g = this.groesse(zustand.raum);
    ctx.save();
    ctx.strokeStyle = "rgba(90, 192, 168, 0.7)";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, g.breite - 10, g.hoehe - 10);
    ctx.restore();
  },

  // Randhinweise (#82): Liegt eine Figur außerhalb des Bildes (ein Bildschirm: jede Figur; online: der Mitspieler), zeigt ein Pfeil in ihrer Farbe
  // am Bildrand, wo sie ist; ein schießender Gegner außerhalb des Bildes bekommt einen kleinen roten Keil. In Räumen bis 20 × 12 gibt es beides nie.
  // Farben der Figuren 1 bis 4 (#95): Gelb, Hellblau, Grün, Pink; sie unterscheiden sich auch in der Helligkeit (Rot bleibt den Gegnern).
  FIGUR_FARBEN: ["#ffd866", "#7fd4ff", "#3fc46b", "#ff7ad9"],
  randHinweise(ctx, zustand, huelle) {
    if (typeof Kamera === "undefined" || (zustand.raum.breite <= this.SICHT.breite && zustand.raum.hoehe <= this.SICHT.hoehe)) return;
    if (zustand.phase === "titel") return;
    const keil = (p, groesse, fuellung, rand) => {
      ctx.save();
      ctx.translate(p.x * this.KACHEL_B, p.y * this.KACHEL_H + this.WAND_H);
      ctx.rotate(Math.atan2(Math.sin(p.winkel) * this.KACHEL_H, Math.cos(p.winkel) * this.KACHEL_B));
      ctx.beginPath();
      ctx.moveTo(groesse, 0);
      ctx.lineTo(-groesse * 0.7, -groesse * 0.75);
      ctx.lineTo(-groesse * 0.35, 0);
      ctx.lineTo(-groesse * 0.7, groesse * 0.75);
      ctx.closePath();
      ctx.fillStyle = fuellung;
      ctx.strokeStyle = rand;
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    for (const e of zustand.gegner || []) {
      const typ = Kern.GEGNERTYPEN[e.typ];
      if (!typ || !(typ.geschossTempo || typ.muster === "strahler") || e.team > 0) continue;
      const p = Kamera.randPfeil(e, this.kamera, this.SICHT);
      if (p) keil(p, 11, "rgba(232, 64, 60, 0.9)", "#3a0d0d");
    }
    const meine = huelle && huelle.meineFigur !== undefined ? huelle.meineFigur : null;
    zustand.spieler.forEach((s, nr) => {
      if (nr === meine || s.raus) return;
      const p = Kamera.randPfeil(s, this.kamera, this.SICHT);
      if (!p) return;
      ctx.save();
      ctx.globalAlpha = s.herzen > 0 ? 1 : 0.55; // am Boden: blasser
      keil(p, 20, this.FIGUR_FARBEN[nr] || "#ffffff", "#101018");
      ctx.font = Rahmen.schrift(20);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#101018";
      const m = { x: p.x * this.KACHEL_B - Math.cos(p.winkel) * 30, y: p.y * this.KACHEL_H + this.WAND_H - Math.sin(p.winkel) * 30 };
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.beginPath(); ctx.arc(m.x, m.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = this.FIGUR_FARBEN[nr] || "#ffffff";
      ctx.fillText("P" + (nr + 1), m.x, m.y + 1);
      ctx.restore();
    });
  },

  // Die Karten der Wahlphase (px auf der Leinwand): n Rechtecke { x, y, b, h } nebeneinander, mittig.
  // Eingabe und Zeichnen fragen hier nach, damit der Klick genau die gezeichnete Karte trifft.
  wahlkartenRechtecke(raum, n) {
    const g = this.groesse(raum);
    const b = Textpassen.KARTE.b, h = Textpassen.KARTE.h, luecke = 40;
    const x0 = (g.breite - (n * b + (n - 1) * luecke)) / 2;
    const y = (g.hoehe - h) / 2 + 30;
    return Array.from({ length: n }, (_, k) => ({ x: x0 + k * (b + luecke), y, b, h }));
  },

  // Text in eine Box setzen (Textpassen): umbrochen, Schrift von max bis min verkleinert; mittig (Standard) oder links, oben in der Box.
  // o: { x (Mitte bzw. linker Rand), y (oben), b, h, max, min, fett, farbe, links }. Gibt das Ergebnis von Textpassen.einpassen zurück.
  textKasten(ctx, text, o) {
    const messen = (t, px, fett) => { ctx.font = fett ? Rahmen.schrift(px) : px + "px sans-serif"; return ctx.measureText(t).width; }; // fett: Pixel-Schrift (#110)
    const r = Textpassen.einpassen(text, { breite: o.b, hoehe: o.h, max: o.max, min: o.min, fett: o.fett, messen });
    ctx.save();
    ctx.font = o.fett ? Rahmen.schrift(r.px) : r.px + "px sans-serif";
    ctx.fillStyle = o.farbe || "#ffffff";
    ctx.textAlign = o.links ? "left" : "center";
    ctx.textBaseline = "middle";
    const y0 = o.mittig ? o.y + (o.h - r.zeilen.length * r.zeilenHoehe) / 2 : o.y;
    r.zeilen.forEach((z, i) => ctx.fillText(z, o.x, y0 + i * r.zeilenHoehe + r.zeilenHoehe / 2));
    ctx.restore();
    return r;
  },

  // Koop: wer in der Kartenwahl noch fehlt, z. B. "Spieler 2 und 4 wählen noch …" (#98)
  wartetAufWahl(zustand, meine) {
    const fehlt = (zustand.gewaehlt || []).map((g, nr) => (g || nr === meine || zustand.spieler[nr].raus ? null : nr + 1)).filter(Boolean);
    if (zustand.spieler.length < 3) return "Mitspieler wählt noch …";
    return "Spieler " + (fehlt.length > 1 ? fehlt.slice(0, -1).join(", ") + " und " : "") + fehlt[fehlt.length - 1] + (fehlt.length > 1 ? " wählen" : " wählt") + " noch …";
  },

  // Die Wahl stoppt im Einzelspiel die Spielzeit. Nur die Anzeige misst Millisekunden,
  // der gemeinsame Spielzustand und das Zeitlimit im Koop bleiben davon unabhängig.
  kartenFarben: ["#60edd2", "#ffcb62", "#ceabff"],

  // Merkt sich die angebotenen Stufen. Erst eine vom Kern übernommene Wahl löst
  // die Bestätigung aus, auch bei einer automatischen Wahl im Koop.
  wahlWechsel(z, meine, jetzt) {
    const liste = z.phase === "levelup" && this.eigeneAuswahl(z, meine);
    const nr = z.gewaehlt ? meine : z.wahlSpieler;
    const schluessel = liste && [nr, z.spieler[nr].stufe, ...liste].join("/");
    const alt = this.wahlAnzeige;
    if (alt && alt.schluessel === schluessel) return alt;
    if (alt && !liste && (z.phase === "spiel" || z.phase === "levelup")) {
      const s = z.spieler[alt.nr];
      const k = alt.liste.findIndex((typ) => s && s.gesammelt[typ] > (alt.gesammelt[typ] || 0));
      if (k >= 0) this.wahlErfolg = { typ: alt.liste[k], k, start: jetzt };
    }
    if (liste || (z.phase !== "spiel" && z.phase !== "levelup")) this.wahlErfolg = null;
    this.wahlAnzeige = liste ? { schluessel, liste, nr, gesammelt: z.spieler[nr].gesammelt, start: jetzt, fokus: liste.map(() => 0), zuletzt: jetzt } : null;
    return this.wahlAnzeige;
  },

  // Stufenecken im Raster der Sprites.
  kartenFeld(ctx, x, y, b, h, farbe, e = 4) {
    ctx.fillStyle = farbe;
    ctx.fillRect(x + 2 * e, y, b - 4 * e, h);
    ctx.fillRect(x + e, y + e, e, h - 2 * e);
    ctx.fillRect(x + b - 2 * e, y + e, e, h - 2 * e);
    ctx.fillRect(x, y + 2 * e, e, h - 4 * e);
    ctx.fillRect(x + b - e, y + 2 * e, e, h - 4 * e);
  },

  kartenStern(ctx, x, y, s, farbe) {
    ctx.fillStyle = farbe;
    ctx.fillRect(x - s, y - 3 * s, 2 * s, 6 * s);
    ctx.fillRect(x - 3 * s, y - s, 6 * s, 2 * s);
    ctx.fillStyle = "#fffbe3";
    ctx.fillRect(x - s, y - s, 2 * s, 2 * s);
  },

  kartenSymbol(ctx, typ, x, y, gr) {
    const d = Kern.FAEHIGKEITEN[typ];
    const eigenes = Bilder.holen("ding-" + typ);
    if (!eigenes && this.ersatzBild(ctx, typ, x, y, gr)) return;
    const bild = eigenes || Bilder.holen(d.bild.split("/")[1]);
    if (bild) ctx.drawImage(bild, x, y, gr, gr);
    else this.kartenStern(ctx, x + gr / 2, y + gr / 2, Math.round(gr / 9), d.farbe);
  },

  wahlkarte(ctx, typ, k, r, gesammelt, touch, zeit, fokus, ruhig, sperre) {
    const d = Kern.FAEHIGKEITEN[typ], K = Textpassen.KARTE;
    const farbe = this.kartenFarben[k], b = r.b, h = r.h, mx = b / 2, inn = b - 2 * K.innen;
    const t = ruhig ? 1 : Math.max(0, Math.min(1, (zeit - 75 * k) / 310));
    const welle = ruhig ? 0 : Math.sin(zeit / 380 + 2 * k);
    ctx.save();
    ctx.translate(r.x, r.y);
    // Die Anzeige folgt genau der Eingabesperre aus #93.
    if (sperre > 0) ctx.globalAlpha = 0.84 - 0.26 * sperre;
    // Fester Rahmen und Taste. Nur die Innenseite der Karte bewegt sich.
    this.kartenFeld(ctx, -4, -4, b + 8, h + 16, "#090c1d", 6);
    this.kartenFeld(ctx, 0, 6, b, h, "#353452", 5);
    this.kartenFeld(ctx, 0, 0, b, h, fokus ? "#fffbe3" : farbe, 5);
    this.kartenFeld(ctx, 4, 4, b - 8, h - 8, fokus ? "#2a2b48" : "#1c2038");
    ctx.save();
    ctx.globalAlpha *= 0.10 + 0.13 * fokus + 0.18 * (1 - t);
    this.kartenFeld(ctx, 9, 9, b - 18, 92, farbe, 3);
    ctx.globalAlpha = 0.12;
    // Lichtstreifen hinter dem Icon
    for (let i = 0; i < 12; i++) {
      const x = 14 + i * 23;
      ctx.fillRect(x, 24 + (i % 3) * 10, 4, 48 - (i % 3) * 12);
    }
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const s = ruhig ? 2 : 2 + Math.round(Math.sin(zeit / 220 + i * 4 + k));
      const x = [36, 68, 87, b - 36, b - 68, b - 87][i];
      this.kartenStern(ctx, x, [63, 34, 76, 33, 72, 39][i], s, farbe);
    }
    // Beim Aufdecken läuft ein Lichtpunkt vom oberen Rand in beide Ecken.
    if (t < 1 && t > 0) {
      for (const seite of [-1, 1]) {
        const x = mx + seite * Math.round((mx - 12) * (1 - (1 - t) ** 2));
        this.kartenStern(ctx, x, 2, 4 - Math.floor(4 * t), farbe);
      }
    }
    const sprung = (1 - t) * (1 - t) * Math.cos(t * 7);
    const gr = 80 + Math.round(8 * fokus - 24 * sprung) * 2;
    const y = Math.round(55 + 12 * sprung + 3 * welle - gr / 2);
    this.kartenSymbol(ctx, typ, mx - gr / 2, y, gr);
    this.textKasten(ctx, d.name, { x: mx, y: K.nameY, b: inn, h: K.nameH, max: 30, min: 16, fett: true, mittig: true, farbe: "#fff8e6" });
    this.textKasten(ctx, d.beschreibung, { x: mx, y: K.textY, b: inn, h: K.textH, max: 22, min: 14, farbe: "#e1e4f6", mittig: true });
    const stufe = gesammelt + 1;
    ctx.font = Rahmen.schrift(20);
    ctx.fillStyle = farbe;
    ctx.fillText(d.maxStufe === 1 ? "Einmalig" : "Stufe " + stufe + " von " + d.maxStufe, mx, K.stufeY - 5);
    if (d.maxStufe > 1) {
      for (let i = 0; i < d.maxStufe; i++) {
        ctx.fillStyle = i < gesammelt ? farbe : i === gesammelt ? "#fffbe3" : "#494c69";
        ctx.fillRect(mx + (i - d.maxStufe / 2) * 28 + 2, K.stufeY + 9, 24, 5);
      }
    }
    const ty = K.tasteY + 3;
    if (sperre > 0) {
      this.kartenFeld(ctx, 14, ty - 22, b - 28, 44, "#10142a", 3);
      ctx.fillStyle = farbe;
      ctx.font = Rahmen.schrift(20);
      ctx.fillText("Gleich bereit", mx, ty - 3);
      ctx.fillRect(22, ty + 13, Math.round((b - 44) * (1 - sperre)), 5);
      ctx.restore();
      return;
    }
    this.kartenFeld(ctx, 14, ty - 22, b - 28, 44, fokus ? "#fffbe3" : farbe, 3);
    if (!touch) {
      this.kartenFeld(ctx, mx - 70, ty - 15, 30, 30, "#191b33", 2);
      ctx.font = Rahmen.schrift(20);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(k + 1), mx - 55, ty + 1);
    }
    ctx.fillStyle = "#171b33";
    ctx.font = Rahmen.schrift(20);
    ctx.fillText(touch ? "Antippen" : "Wählen", mx + (touch ? 0 : 17), ty + 1);
    ctx.restore();
  },

  wahlkarten(ctx, zustand, meine = 0) {
    if (zustand.phase !== "levelup" && !this.wahlAnzeige && !this.wahlErfolg) return;
    const jetzt = this.uhr();
    const wahl = this.wahlWechsel(zustand, meine, jetzt);
    const g = this.groesse(zustand.raum), mx = g.breite / 2;
    const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (zustand.phase === "levelup") {
      const rest = Kern.wahlRest(zustand);
      ctx.fillStyle = "rgba(10, 11, 33, 0.83)";
      ctx.fillRect(0, 0, g.breite, g.hoehe);
      if (wahl) {
        const touch = document.body.classList.contains("touch") || matchMedia("(pointer: coarse)").matches;
        const karten = this.wahlkartenRechtecke(zustand.raum, wahl.liste.length);
        const sperre = this.kartenSperre(zustand, meine);
        const zeit = jetzt - wahl.start, kopf = karten[0].y - 77;
        ctx.font = Rahmen.schrift(50);
        const titel = zustand.bossRush && zustand.bossRush.stufe === "pause" ? "BELOHNUNG" : "STUFE " + zustand.spieler[wahl.nr].stufe;
        ctx.fillStyle = "#7b412f";
        ctx.fillText(titel, mx, kopf + 4);
        ctx.fillStyle = "#ffda77";
        ctx.fillText(titel, mx, kopf);
        const abstand = Math.ceil(ctx.measureText(titel).width / 2) + 32;
        for (const seite of [-1, 1]) {
          const x = mx + seite * abstand;
          this.kartenStern(ctx, x, kopf, ruhig ? 4 : 4 + Math.round(Math.sin(zeit / 200)), "#ffcb62");
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = "#ffcb62";
            ctx.fillRect(x + seite * 22, kopf - 9 + i * 8, seite * (68 - 19 * i), 4);
          }
        }
        ctx.fillStyle = "#fff8e6";
        ctx.font = Rahmen.schrift(20);
        ctx.fillText("Wähle eine Fähigkeit" + (rest === null ? "" : "   ·   " + rest + " s"), mx, kopf + 45);
        // Kurzer Fächer aus Pixel-Konfetti, ohne Zufall oder eigene Animationsschleife.
        if (!ruhig && zeit < 1000) {
          ctx.save();
          const t = zeit / 1000;
          ctx.globalAlpha = 1 - t * t;
          for (let i = 0; i < 32; i++) {
            const seite = i % 2 ? 1 : -1;
            const x = mx + seite * (175 + (120 + (i * 83) % 310) * (2 * t - t * t));
            const y = kopf - (80 + (i * 27) % 220) * t + 720 * t * t;
            ctx.fillStyle = this.kartenFarben[i % 3];
            ctx.fillRect(Math.round(x), Math.round(y), 5, Math.round(8 * Math.cos(i + t * 16)));
          }
          ctx.restore();
        }
        const zeiger = !touch && this.zeiger && this.zeiger[meine];
        const p = zeiger && this.aufSchirm(zeiger.x, zeiger.y);
        // Zeitbasierter Fokus hält die Bewegung auch bei schwankender Bildrate gleich schnell.
        const schritt = ruhig ? 1 : Math.min(1, (jetzt - wahl.zuletzt) / 110);
        wahl.zuletzt = jetzt;
        karten.forEach((r, k) => {
          const aktiv = sperre === 0 && p && p.x >= r.x && p.x <= r.x + r.b && p.y >= r.y && p.y <= r.y + r.h;
          wahl.fokus[k] = Math.max(0, Math.min(1, wahl.fokus[k] + (aktiv ? schritt : -schritt)));
          const typ = wahl.liste[k];
          this.wahlkarte(ctx, typ, k, r, wahl.gesammelt[typ] || 0, touch, zeit, wahl.fokus[k], ruhig, sperre);
        });
      } else {
        ctx.fillStyle = "#fff8e6";
        ctx.font = Rahmen.schrift(40);
        ctx.fillText(this.wartetAufWahl(zustand, meine), mx, g.hoehe / 2);
        if (rest !== null) {
          ctx.font = "26px sans-serif";
          ctx.fillText("Automatische Wahl in " + rest + " s", mx, g.hoehe / 2 + 48);
        }
      }
    }
    if (this.wahlErfolg) {
      const { typ, k, start } = this.wahlErfolg;
      const t = Math.min(1, (jetzt - start) / 850);
      if (t === 1) this.wahlErfolg = null;
      else {
        const farbe = this.kartenFarben[k], name = Kern.FAEHIGKEITEN[typ].name;
        ctx.font = Rahmen.schrift(20);
        const b = Math.ceil(ctx.measureText(name).width / 2) * 2 + 84;
        const y = ruhig ? 78 : 78 + Math.round(30 * (1 - t) ** 4);
        ctx.globalAlpha = ruhig ? 1 : Math.min(1, (1 - t) * 4);
        this.kartenFeld(ctx, mx - b / 2, y, b, 52, farbe);
        this.kartenFeld(ctx, mx - b / 2 + 3, y + 3, b - 6, 46, "#191b33");
        this.kartenSymbol(ctx, typ, mx - b / 2 + 14, y + 10, 32);
        ctx.fillStyle = "#fff8e6";
        ctx.fillText(name, mx + 20, y + 27);
        if (!ruhig) for (const s of [-1, 1]) this.kartenStern(ctx, mx + s * (b / 2 + 20 + Math.round(t * 36)), y + 26, 4 - Math.floor(4 * t), farbe);
      }
    }
    ctx.restore();
  },


  // Ticks als "mm:ss" (z. B. 3725 Ticks bei 60 Ticks pro Sekunde = 01:02).
  zeitText(ticks) {
    const sekunden = Math.floor(ticks / Kern.TICKS_PRO_SEKUNDE);
    return String(Math.floor(sekunden / 60)).padStart(2, "0") + ":" + String(sekunden % 60).padStart(2, "0");
  },

  // === Boss Rush (#96) ===
  // Zeit mit Zehntelsekunde: 16290 Ticks = "04:31,5"
  bossZeit(ticks) {
    return this.zeitText(ticks) + "," + Math.floor((ticks % Kern.TICKS_PRO_SEKUNDE) * 10 / Kern.TICKS_PRO_SEKUNDE);
  },
  bossName(nr) {
    return Kern.GEGNERTYPEN[Kern.SCHULEN[nr].endgegner].name;
  },
  // Bietet dieser Bildschirm den Boss Rush an? Nur nach einem gewonnenen Run (nicht nach dem Boss Rush selbst).
  bossRushAngebot(zustand) {
    return !!zustand && zustand.phase === "sieg" && !zustand.bossRush && !zustand.dunkel;
  },
  // Die Knöpfe des Sieg-Bildschirms (Rechtecke in px, auch für Klick und Tippen in js/eingabe.js). Im Koop ohne „Figur wählen“ (die Figur steht in der Lobby fest); dort steht, wer startet.
  siegKnoepfe(zustand) {
    // Der Dark Mode (#113) ist der Hauptweg und darum groß.
    const g = this.groesse(zustand.raum), luecke = 18, arten = [["dunkel", 420], ["bossrush", 190], ["neu", 250], ["figur", 250]].slice(0, zustand.spieler.length > 1 ? 3 : 4);
    let x = (g.breite - 420 - 190 - 500 - 3 * luecke) / 2 - luecke;
    return arten.map(([art, b]) => { const r = { art, x: x + luecke, y: art === "dunkel" ? g.hoehe - 78 : g.hoehe - 70, b, h: art === "dunkel" ? 60 : 48 }; x = r.x + b; return r; });
  },
  // Während der Sperre des Kerns sind sie blass und ein Balken füllt sich (wie bei den Karten, #93)
  siegKnoepfeZeichnen(ctx, zustand, touch) {
    const texte = { dunkel: (touch ? "" : "N: ") + "Dark Mode \u2013 Nachsitzen", neu: (touch ? "" : "Enter: ") + "Neues Spiel", bossrush: (touch ? "" : "B: ") + "Boss Rush", figur: (touch ? "" : "F: ") + "Figur wählen" };
    const knoepfe = this.siegKnoepfe(zustand), a = knoepfe[0], z = knoepfe[knoepfe.length - 1], sperre = zustand.sperre / Kern.VORBEI_SPERRE;
    ctx.save();
    if (sperre > 0) {
      const b = z.x + z.b - a.x;
      ctx.fillStyle = "#2b3040"; ctx.fillRect(a.x, a.y + a.h + 8, b, 6);
      ctx.fillStyle = "#ffd866"; ctx.fillRect(a.x, a.y + a.h + 8, b * (1 - sperre), 6);
      ctx.globalAlpha = 0.45;
    }
    for (const r of knoepfe) Rahmen.knopf(ctx, r, texte[r.art], { art: r.art === "dunkel" ? "nacht" : r.art === "bossrush" ? "rot" : r.art === "neu" ? "gold" : "blau" });
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (zustand.spieler.length > 1) { // Koop: wer startet (am Platz des dritten Knopfs)
      const mx = z.x + z.b + 18 + z.b / 2;
      Rahmen.feld(ctx, mx - 120, z.y - 2, 240, 54);
      Rahmen.text(ctx, "Wer zuerst drückt,", mx, z.y + 13, 20);
      Rahmen.text(ctx, "startet für alle.", mx, z.y + 38, 20);
    }
    ctx.restore();
  },
  // Tafel zwischen zwei Kämpfen: erst der Sieg mit der Heilung, nach der Belohnung der nächste Endgegner mit Countdown
  bossRushTafel(ctx, zustand) {
    const b = zustand.bossRush;
    if (!b || b.stufe === "kampf" || (zustand.phase !== "spiel" && zustand.phase !== "pause")) return;
    const g = this.groesse(zustand.raum), jubel = b.stufe === "jubel", breite = 660, x = (g.breite - breite) / 2, y = 150, h = 150;
    ctx.save();
    ctx.fillStyle = "rgba(8,10,16,0.88)";
    ctx.strokeStyle = jubel ? "#7be08a" : "#ffd84a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, y, breite, h, 18);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = Rahmen.schrift(40);
    ctx.fillText(jubel ? this.bossName(b.nr) + " besiegt!" : "Gleich: " + this.bossName(b.nr + 1), g.breite / 2, y + 42, breite - 40);
    ctx.font = Rahmen.schrift(30);
    ctx.fillStyle = jubel ? "#ff8a9a" : "#ffd84a";
    ctx.fillText(jubel ? "+" + Kern.BOSSRUSH.heilung + " Herzen" : "Kampf " + (b.nr + 2) + " von " + Kern.SCHULEN.length + " beginnt in " + Math.ceil(b.rest / Kern.TICKS_PRO_SEKUNDE), g.breite / 2, y + 86);
    ctx.font = "20px sans-serif";
    ctx.fillStyle = "#cfd3dc";
    ctx.fillText((jubel ? "Gleich gibt es eine Belohnung" : "Kurz durchatmen") + " \u2013 die Uhr steht bei " + this.zeitText(b.ticks), g.breite / 2, y + 122);
    ctx.restore();
  },
  // Ergebnis-Bildschirm nach dem Boss Rush (Phase sieg oder vorbei): Zeit und Bestzeit bzw. geschaffte Endgegner, darunter alle Endgegner mit ihrer Zeit
  bossRushErgebnis(ctx, zustand, huelle, touch, g) {
    const b = zustand.bossRush, best = huelle && huelle.bestzeit, mitte = g.breite / 2, alle = Kern.SCHULEN.length;
    const zeile = (text, px, farbe, y) => { ctx.font = Rahmen.schrift(px); ctx.fillStyle = farbe; ctx.fillText(text, mitte, y, g.breite - 40); };
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    zeile(b.fertig ? "Boss Rush geschafft!" : "Boss Rush vorbei", 50, "#fff0c1", 62);
    if (b.fertig) {
      zeile("Zeit: " + this.bossZeit(b.ticks) + (best && best.ticks ? "   Bestzeit: " + this.bossZeit(best.ticks) : ""), 30, "#ffffff", 130);
      const wo = " (" + (zustand.modus === "easy" ? "Easy Mode, " : "") + (b.figuren > 1 ? b.figuren + " Figuren" : "allein") + ")";
      if (best && best.debug) zeile("Debug-Modus: Die Zeit wird nicht gespeichert", 20, "#ff9d2e", 178);
      else if (best) zeile(best.neu ? "Neue Bestzeit!" + (best.alt ? "  Bisher " + this.bossZeit(best.alt) : "") + wo : "Bestzeit" + wo, 20, best.neu ? "#ffd84a" : "#cfd3dc", 178);
    } else {
      zeile("Geschafft: " + b.geschafft + " von " + alle + " Endgegnern", 30, "#ffd84a", 130);
      zeile("Zeit: " + this.bossZeit(b.ticks), 20, "#cfd3dc", 178);
    }
    const breite = 620, x = mitte - breite / 2;
    for (let nr = 0; nr < alle; nr++) {
      const y = 222 + nr * 54, geschafft = nr < b.geschafft, hier = nr === b.geschafft && !b.fertig;
      ctx.fillStyle = geschafft ? "rgba(70,160,90,0.28)" : hier ? "rgba(200,50,60,0.32)" : "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.roundRect(x, y, breite, 46, 10);
      ctx.fill();
      ctx.font = Rahmen.schrift(30);
      ctx.fillStyle = geschafft ? "#7be08a" : hier ? "#ff8a80" : "#9aa1b0";
      ctx.textAlign = "left";
      ctx.fillText((geschafft ? "\u2713 " : hier ? "\u2717 " : "\u25CB ") + this.bossName(nr), x + 20, y + 24);
      ctx.textAlign = "right";
      if (geschafft) ctx.fillText(this.bossZeit(b.zeiten[nr]), x + breite - 20, y + 24);
      ctx.textAlign = "center";
    }
    if (zustand.sperre > 0) return;
    this.vorbeiKnoepfeZeichnen(ctx, zustand, touch);
  },

  // Bild über dem Spiel. Phase titel: Klassenzimmer mit Figurenwahl; vorbei und sieg: Zeugnis (js/bildschirme.js); pause: abdunkeln und ein Schild.
  // huelle (optional): { frageZuruecksetzen } – die Hülle fragt gerade, ob alle Freischaltungen gelöscht werden sollen.
  zeichneMeldung(ctx, zustand, huelle) {
    if (!["titel", "pause", "vorbei", "sieg"].includes(zustand.phase)) return;
    const touch = document.body.classList.contains("touch") || matchMedia("(pointer: coarse)").matches; // auf dem Tablet heißt es „Tippen“
    const g = this.groesse(zustand.raum);
    ctx.save();
    if (zustand.phase === "titel") Bildschirme.titel(this, ctx, zustand, huelle, touch, g);
    else if (zustand.phase === "pause") {
      const lauf = typeof Lauf === "undefined" ? null : Lauf.text(zustand), h = lauf ? 150 : 112, y = (g.hoehe - h) / 2; // #103: Seed zum Abschreiben
      ctx.fillStyle = "rgba(16,10,26,0.55)";
      ctx.fillRect(0, 0, g.breite, g.hoehe);
      Rahmen.tafel(ctx, g.breite / 2 - 210, y, 420, h);
      Rahmen.text(ctx, "Pause", g.breite / 2, y + 58, 50, { farbe: "#fff0c1", rand: "#0c2928" });
      if (lauf) Rahmen.text(ctx, lauf, g.breite / 2, y + 108, 20, { farbe: "#ffca43", breite: 370 });
    } else if (zustand.bossRush) { // #96: Ergebnis des Boss Rush
      Rahmen.hintergrund(ctx, Bilder.holen(zustand.bossRush.fertig ? "menue-sieg" : "menue-klasse"), g.breite, g.hoehe, 0.5);
      Rahmen.tafel(ctx, g.breite / 2 - 400, 8, 800, 478);
      this.bossRushErgebnis(ctx, zustand, huelle, touch, g);
    } else Bildschirme.ergebnis(this, ctx, zustand, huelle, touch, g);
    ctx.restore();
  },

  // Figurenwahl (#48): sieben Karten nebeneinander (Rechtecke in px, auch für das Antippen). Karte n gehört zu Figur n + 1.
  figurwahlRechtecke() {
    return Array.from({ length: Kern.AUSSEHEN_ANZAHL }, (_, k) => ({ x: 98 + k * 155, y: 112, b: 150, h: 264 }));
  },

  // Schalter „Easy Mode“ auf dem Titel (#83), oben rechts neben dem Titel (Rechteck in px, auch für das Antippen; Taste E schaltet ebenso).
  easyKnopf() {
    return { x: 956, y: 60, b: 216, h: 40 };
  },
  easySchalterZeichnen(ctx, zustand, touch) {
    const r = this.easyKnopf(), an = zustand.modus === "easy";
    Rahmen.knopf(ctx, r, (touch ? "" : "E: ") + "Easy Mode " + (an ? "an" : "aus"), { art: an ? "rosa" : "leer", schieb: 14 });
    if (!this.geschossBild(ctx, this.filmOder("hud-schnuller"), r.x + 22, r.y + r.h / 2 - 2, 32)) this.babyForm(ctx, "schnuller", r.x + 6, r.y, 1);
  },

  taste(aktion, sonst) { return typeof Einstellungen !== "undefined" ? Einstellungen.taste(aktion) : sonst; }, // Name der belegten Taste (#106)

  // Knöpfe nach dem Run (Rechtecke in px): „Neuer Versuch“ und, allein, „Figur wählen“ (auch Taste F). Ein Klick anderswo startet ebenfalls neu.
  vorbeiKnoepfe(zustand) {
    const g = this.groesse(zustand.raum), allein = zustand.spieler.length === 1, b = 330, y = g.hoehe - 68;
    return allein ? [{ art: "neu", x: g.breite / 2 - b - 14, y, b, h: 50 }, { art: "figur", x: g.breite / 2 + 14, y, b, h: 50 }] : [{ art: "neu", x: g.breite / 2 - b / 2, y, b, h: 50 }];
  },
  zweiterVersuch(zustand) { return zustand.phase === "vorbei" && !!zustand.dunkel && zustand.dunkel.versuch < Kern.DUNKEL.WERTE.versuche; }, // #113
  vorbeiKnoepfeZeichnen(ctx, zustand, touch) {
    if (zustand.sperre > 0) return;
    for (const r of this.vorbeiKnoepfe(zustand)) Rahmen.knopf(ctx, r, r.art === "neu" ? (touch ? "Tippen" : "Klicken oder Enter") + (this.zweiterVersuch(zustand) ? ": letzter Versuch" : zustand.dunkel ? ": neues Spiel" : ": neuer Versuch") : (touch ? "" : "F: ") + "Figur wählen", { art: r.art === "neu" ? "gold" : "blau" });
  },
  figurenwahlKnopf(raum) {
    return this.vorbeiKnoepfe({ raum, spieler: [0] })[1];
  },

  // Werte der fünf Figuren für die Balken (einmal gerechnet, aus dem Kern und Werte; nichts doppelt gepflegt)
  charakterWerte() {
    if (!this.charakterMerk) this.charakterMerk = Kern.CHARAKTERE.map((_, k) => k + 1).map((nr) => Werte.berechne(Kern.neuesSpiel(1, { stockwerk: Kern.MINI_STOCKWERK, phase: "spiel", freigeschaltet: Kern.CHARAKTERE.filter((c) => c.typ).map((c) => c.typ), figur: [nr] }).spieler[0]));
    return this.charakterMerk;
  },
  // Die vier Balken einer Figur: Anteil 0 bis 1 gegen den besten Wert aller Figuren (bei Herzen und Tempo mit etwas Luft), Beschriftung und Zahl
  // easy (#83): im Easy Mode steht bei den Herzen „+2“ dabei (nicht beim Nerd: er bleibt bei 1 Herz).
  charakterBalken(nr, easy) {
    const alle = this.charakterWerte(), w = alle[nr - 1];
    const hoechst = (f) => Math.max(...alle.map((a) => a[f]));
    return [
      { name: "Herzen", anteil: w.herzenMax / hoechst("herzenMax"), text: String(w.herzenMax) + (easy && !Kern.CHARAKTERE[nr - 1].werte.herzenFest ? "+" + Kern.EASY.herzenPlus : "") },
      { name: "Tempo", anteil: w.tempo / hoechst("tempo"), text: Werte.zahl(w.tempo) },
      { name: "Wurf", anteil: w.dpsWurf / hoechst("dpsWurf"), text: Werte.zahl(w.dpsWurf) },
      { name: "Schlag", anteil: w.dpsSchlag / hoechst("dpsSchlag"), text: Werte.zahl(w.dpsSchlag) },
    ];
  },

  // Neu freigeschaltete Typen für diesen Rechner: ohne Hülle (Tests) alle, sonst ohne die eigenen (Kern.neuFuerMich).
  neuListe(zustand, huelle) {
    return huelle && huelle.eigene ? Kern.neuFuerMich(huelle.eigene, zustand) : zustand.neuFreigeschaltet || [];
  },

};

if (typeof module !== "undefined") module.exports = Zeichnen;
