// Dark Mode „Nachsitzen“ (#113): die Regeln. Reine Logik wie js/kern.js, der sie benutzt (dunkelKern(helfer) liefert Werte und Funktionen).
// Nach einem gewonnenen Run wacht die Figur im Klassenraum auf: derselbe Run noch einmal, alles verfallen, mit der Ausrüstung aus dem gewonnenen Run.
//   zustand.dunkel (nur im Dark Mode da): { versuch: 1 | 2, start: [Figuren vom Anfang, für den zweiten Versuch], ende: true (Raum der Schule) }
//   zustand.szene (nur solange sie läuft): { art: "aufwachen", rest, dauer }; das Spiel steht, Bestätigen überspringt sie
//   Felder eines Gegners: untot, steht (so oft steht er noch auf), voll (seine Leben), liegt (Ticks am Boden, harmlos; ein Treffer besiegt ihn dann endgültig),
//   aufstand (Ticks seit dem Aufstehen, nur Anzeige), traege (Faktor aufs Tempo), zusatz (neuer Angriff eines Endgegners, siehe ZUSATZ)
// Gleichlauf: nur + - * / und Math.sqrt, Math.floor ...; Sinus und Kosinus kommen aus dem Kern (ein Test sucht nach den verbotenen Funktionen).
const dunkelKern = function (h) {
  const { GEGNERTYPEN, SCHAETZE, laengeXY, sinus, kosinus, zufallszahl, zieher, lebt, dabei, stoesstAn, naechsteFigur, lebenAufEbene } = h;

  const WERTE = {
    eingabe: 1, // Eingabe wahl: 1 auf dem Sieg-Bildschirm startet den Dark Mode (0 ist der Boss Rush)
    versuche: 2,
    szene: 660, szeneMin: 45, // Ticks der Aufwach-Szene; so lange lässt sie sich nicht überspringen
    ebene: 0, haerte: 2, // Grundwerte der Gegner: wie im Erdgeschoss der Schule 3 (die Figur ist voll ausgerüstet) ...
    leben: [1.1, 1.3, 1.5, 1.6], jeEbene: 0.1, // ... mal diesem Faktor je Schule und Ebene tiefer
    mehr: [6, 4, 2, 2], // so viele Gegner kommen je Raum dazu
    hoechstens: 20, // so viele Gegner je Raum höchstens (im Koop gilt KOOP.hoechstens)
    traege: [0.68, 0.72, 0.74, 0.76], // Untote sind langsam
    neueArt: 0.42, // Anteil der Gegner, die zu einer neuen Art werden
    arten: [ // je Schule: Gewichte der neuen Arten
      { schatten: 3, lauerer: 2, pilz: 2, skelett: 2 }, { schatten: 2, lauerer: 2, pilz: 2, skelett: 2 }, { schatten: 2, lauerer: 2, pilz: 2, skelett: 3 }, { schatten: 2, lauerer: 2, pilz: 1, skelett: 3 }],
    horde: 4, // aus einem Gegner werden so viele Schatten
    aufstehen: 0.5, // Anteil der Untoten, die einmal wieder aufstehen
    liegt: 170, liegtSchutz: 14, liegtLeben: 0.1, // Ticks am Boden; erst nach dem Schutz zählt der nächste Treffer (derselbe Schlag soll nicht beides tun)
    erhebt: 0.5, // mit so viel Leben steht er wieder auf
    sporenNaehe: 4, // Kacheln um einen Schimmelpilz: dort stehen Besiegte doppelt so schnell auf
    endgegner: [1.25, 1.25, 1.05, 1.35], // Faktor auf die Leben der vier Endgegner (die der Schule stecken schon drin, siehe verwandle)
  };

  // Neue Gegner (Format wie GEGNERTYPEN). dunkel: nur im Dark Mode; wurzelt: ein Schlag schiebt ihn nicht weg.
  const TYPEN = {
    skelett: { name: "Bio-Skelett", muster: "fernkaempfer", leben: 2, tempo: 0.024, radius: 0.3, schaden: 1, farbe: "#d9d3b8", bild: "gegner/skelett", erfahrung: 4,
               platzhalter: { form: "kasten", buchstabe: "S" }, sichtweite: 11, vergessen: 400, streifTempo: 0.5,
               abstand: 2.5, reichweite: 7, abklingzeit: 150, geschossTempo: 0.05, geschossRadius: 0.16, geschossMuster: "knochen", dunkel: true },
    lauerer: { name: "Spind-Lauerer", muster: "ansturm", leben: 3, tempo: 0, radius: 0.36, schaden: 1, farbe: "#3f6f86", bild: "gegner/lauerer", erfahrung: 4,
               platzhalter: { form: "kasten", buchstabe: "L" }, reichweite: 3.6, vorlauf: 48, ansturmTempo: 0.075, ansturmDauer: 26, erholung: 80, dunkel: true },
    schatten: { name: "Vergessene Klasse", muster: "verfolger", leben: 0.5, tempo: 0.026, radius: 0.26, schaden: 1, farbe: "#4d6b3a", bild: "gegner/schatten", erfahrung: 1,
                platzhalter: { form: "kugel", buchstabe: "V" }, sichtweite: 12, vergessen: 600, streifTempo: 0.6, dunkel: true },
    pilz: { name: "Schimmelpilz", muster: "pilz", leben: 4, tempo: 0, radius: 0.36, schaden: 1, farbe: "#8a6fb0", bild: "gegner/pilz", erfahrung: 4,
            platzhalter: { form: "topf", buchstabe: "P" }, wurzelt: true, reichweite: 6, erste: 90, abklingzeit: 400, wolke: 1.1, vorlauf: 50, dauer: 100, dunkel: true },
    // Der Endgegner des Dark Mode: das Gebäude selbst. Es sitzt in der oberen Wand, sein Maul ist der Trefferbereich. Phasen wie bei der Glocke ("unter": Anteil der Höchstleben).
    schule: { name: "Die Schule selbst", muster: "schule", leben: 1500, tempo: 0, radius: 1.5, schaden: 1, farbe: "#7ad04a", bild: "gegner/schule", erfahrung: 0, endgegner: true, wurzelt: true, koopFaktor: 0.8,
              platzhalter: { form: "kasten", buchstabe: "!" }, dunkel: true, geschossRadius: 0.18, ohneBeruehrung: true,
              rufVorlauf: 60, maxHelfer: 5, helferAbstand: 3, schutzDauer: 80, ersterAngriff: 100,
              zungeVorlauf: 46, zungeNach: 34, zungeDauer: 26, zungeRadius: 0.55, zungeLaenge: 10.5, zungeAbstand: 0.8, // die Zunge (roter Teppich) schlägt aus dem Maul in den Raum
              lampeVorlauf: 58, lampeDauer: 24, lampeRadius: 1, // Lampen fallen von der Decke
              papierVorlauf: 45, // Papiersturm: Reihen von oben mit einer Lücke
              randVorlauf: 80, randDauer: 230, randBreite: 2.4, // Wände: die Seiten des Raums werden zu Mäulern
              // zungen: so viele zugleich; nach: so oft schlägt sie gleich noch einmal zu; reihen, takt, tempo, luecke: Papiersturm; dauer: alle so viele Ticks fällt zusätzlich eine Lampe auf eine Figur
              phasen: {
                wach: { name: "Erwacht", farbe: "#7ad04a", pause: 55, folge: ["zunge", "papier", "spinde", "zunge", "lampen"], zungen: 1, nach: 1, reihen: 4, takt: 42, tempo: 0.07, luecke: 2.8, lampen: 4, dauer: 0 },
                wuetend: { name: "Wütend", farbe: "#f0a02a", unter: 0.66, pause: 42, folge: ["lampen", "zunge", "papier", "zunge", "spinde"], zungen: 2, nach: 1, reihen: 5, takt: 36, tempo: 0.08, luecke: 2.6, lampen: 5, dauer: 150 },
                rasend: { name: "Kein Entkommen", farbe: "#ff465a", puls: true, unter: 0.33, pause: 32, folge: ["waende", "zunge", "papier", "lampen", "zunge", "spinde"], zungen: 3, nach: 2, reihen: 6, takt: 32, tempo: 0.088, luecke: 2.5, lampen: 6, dauer: 100 },
              } },
  };

  // Der neue Angriff jedes Endgegners: alle "alle" Ticks (Phase 1, danach um die Hälfte öfter), immer mit "vor" Ticks Ankündigung. Er läuft neben den alten Mustern her.
  //   echo      Schulglocke: ein Ring aus Klang zieht sich um die Figur zusammen, mit einer Lücke
  //   faul      Ballmaschine: faule Bälle platzen am Boden und hinterlassen Schimmel
  //   sekunden  Turmuhr: Sekunden stehen in der Luft und stürzen dann auf die Figur
  //   nullstelle Funktionator: in einer Reihe reißen Löcher auf, dazwischen ist Platz
  const ZUSATZ = {
    schulglocke: { art: "echo", name: "Echo", alle: 430, vor: 55, n: 16, luecke: 4, radius: 4.4, tempo: 0.055 },
    ballmaschine: { art: "faul", name: "Faule Bälle", alle: 380, vor: 55, n: 3, streuung: 2.6, radius: 0.95, dauer: 260 },
    turmuhr: { art: "sekunden", name: "Stehende Sekunden", alle: 560, vor: 80, n: 5, radius: 5, tempo: 0.09 },
    funktionator: { art: "nullstelle", name: "Nullstellen", alle: 420, vor: 62, schritt: 2.6, radius: 0.85, dauer: 50 },
  };

  // Dunkle Gegenstände mit Haken: liegen im Dark Mode auf den Podesten und bei den Endgegnern (schule: 99 hält sie aus dem normalen Run heraus). Feld nacht: so viel kleiner wird das Licht um die Figur.
  const DING = (name, beschreibung, bild, farbe, wirkung) => ({ name, beschreibung, wirkung, maxStufe: 1, schule: 99, dunkel: true, bild: "items/" + bild, farbe, freischaltung: null });
  const GEGENSTAENDE = {
    rostzirkel: DING("Rostiger Zirkel", "Wurf 2 stärker, aber weniger Licht", "rostzirkel", "#b0603a", { wurfSchaden: 2, nacht: 1 }),
    schwarzeKreide: DING("Schwarze Kreide", "Flieger treffen drei Gegner mehr, aber weniger Licht", "schwarzeKreide", "#5a5470", { durchschlag: 3, nacht: 1 }),
    knochenlineal: DING("Knochenlineal", "Schlag 4 stärker, aber ein Herz weniger", "knochenlineal", "#e0d8bc", { schlagSchaden: 4, herzenMax: -1 }),
    kalterKaffee: DING("Kalter Kaffee", "viel schneller, aber die Rolle braucht länger", "kalterKaffee", "#7a5238", { tempo: 0.014, abklingRolle: 30 }),
    schimmelbrot: DING("Schimmelbrot", "drei Herzen mehr, aber langsamer", "schimmelbrot", "#8fb04a", { herzenMax: 3, herzen: 3, tempo: -0.008 }),
    fremdeBrille: DING("Fremde Brille", "Flieger prallen dreimal ab, aber weniger Licht", "fremdeBrille", "#7ad0c8", { abprall: 3, nacht: 1 }),
    altesKlassenbuch: DING("Altes Klassenbuch", "doppelt so viel Erfahrung, aber nach Treffern kürzer sicher", "altesKlassenbuch", "#8a3a4a", { erfahrungFaktor: 1, schutzPlus: -20 }),
    klammeFinger: DING("Klamme Finger", "Wurf viel öfter, aber der Schlag ist schwächer", "klammeFinger", "#9ab8d8", { abklingWurf: -5, schlagSchaden: -1 }),
  };

  // Der Raum der Schule: oben das Gesicht (drei Reihen Wand, das Maul ragt in den Raum), zwei Tischreste als Deckung. Der Ausgang ist das Maul selbst: Ist die Schule besiegt, steht es offen.
  const RAUM = [
    "####################",
    "####################",
    "#########X##########",
    "#..................#",
    "#..................#",
    "#..................#",
    "#...o..........o...#",
    "#..................#",
    "#..................#",
    "#.........S........#",
    "#..................#",
    "####################",
  ];
  const MAUL = { x: 10, y: 3 }, OBEN = 3; // OBEN: erste freie Reihe

  // === Gegner eines Raums verwandeln ===

  // Werte, mit denen der Kern Leben und Tempo rechnet: [ebene, schule]
  const haerte = (z) => (z.dunkel ? [WERTE.ebene, WERTE.haerte] : [z.ebene, z.schule]);

  function ziehe(z, gewichte) {
    const namen = Object.keys(gewichte);
    let rest = z() * namen.reduce((n, k) => n + gewichte[k], 0);
    for (const k of namen) { if (rest < gewichte[k]) return k; rest -= gewichte[k]; }
    return namen[namen.length - 1];
  }

  // Die Gegner eines eben betretenen Raums (schon mit Koop- und Easy-Regeln, Leben wie im EG der Schule 3) -> verfallen. frei: Kacheln für Zusatzgegner, spieler: für die Beute.
  // Liefert neue Gegner mit ids von 0 an. Der Zufallsstand des Runs läuft nicht weiter (eigener Zieher).
  function verwandle(zustand, gegner, frei, stand, grenze) {
    if (gegner.length === 0) return gegner;
    const z = zieher((stand ^ 0x3f6a91c7) | 0), schule = Math.min(3, zustand.schule || 0), tief = Math.max(0, 2 - zustand.ebene);
    const boss = gegner.find((g) => GEGNERTYPEN[g.typ].endgegner);
    if (boss) {
      const f = WERTE.endgegner[schule], Z = ZUSATZ[boss.typ];
      return gegner.map((g) => (g !== boss ? g : { ...g, leben: Math.ceil(g.leben * f), lebenMax: Math.ceil((g.lebenMax || g.leben) * f), untot: true, beute: beuteFuer(zustand, stand), ...(Z ? { zusatz: { in: Math.round(Z.alle * 0.6), nr: 0 } } : {}) }));
    }
    const faktor = WERTE.leben[schule] * (1 + WERTE.jeEbene * tief);
    const plaetze = frei.slice();
    let alle = gegner.slice();
    for (let k = 0; k < WERTE.mehr[schule] && alle.length < grenze && plaetze.length > 0; k++) {
      const ort = plaetze.splice(Math.floor(z() * plaetze.length), 1)[0], wie = gegner[Math.floor(z() * gegner.length)];
      alle.push({ ...wie, x: ort.i + 0.5, y: ort.j + 0.5 });
    }
    const neu = [];
    let lauerer = 0, pilze = 0;
    alle.forEach((g, k) => {
      const wurf = z(), wahl = ziehe(z, WERTE.arten[schule]), steht = z() < WERTE.aufstehen;
      let art = wurf < WERTE.neueArt ? wahl : null;
      if (art === "lauerer" && ++lauerer > 2) art = null; // nicht der ganze Raum voller Spinde
      if (art === "pilz" && ++pilze > 2) art = null;
      if (art === "schatten" && neu.length + WERTE.horde + (alle.length - k - 1) > grenze) art = null;
      const mal = g.leben / Math.max(1, lebenAufEbene(g.typ, WERTE.ebene, WERTE.haerte)); // Koop, Easy Mode, Verstärkung und Fluch bleiben als Faktor erhalten
      const { elite, ...schlicht } = g, traege = WERTE.traege[schule];
      if (!art) {
        const leben = Math.ceil(g.leben * faktor);
        neu.push({ ...g, leben, voll: leben, untot: true, traege, ...(steht ? { steht: 1 } : {}) });
      } else if (art === "schatten") {
        const leben = Math.max(1, Math.ceil(lebenAufEbene("schatten", WERTE.ebene, WERTE.haerte) * mal * faktor));
        for (let n = 0; n < WERTE.horde; n++) {
          const dx = n % 2 === 0 ? -0.2 : 0.2, dy = n < 2 ? -0.18 : 0.18; // innerhalb der Kachel (Radius 0,26), sonst steckte er in der Wand
          neu.push({ ...schlicht, typ: "schatten", x: g.x + dx, y: g.y + dy, leben, voll: leben, traege: 0.8, nr: Math.floor(z() * 3), anteil: (g.anteil === undefined ? 1 : g.anteil) * 0.4 });
        }
      } else {
        const leben = Math.ceil(lebenAufEbene(art, WERTE.ebene, WERTE.haerte) * mal * faktor);
        neu.push({ ...schlicht, typ: art, leben, voll: leben, traege: art === "lauerer" ? 1 : 0.8, ...(art === "skelett" ? { steht: 99 } : {}) });
      }
    });
    return neu.map((g, id) => ({ ...g, id }));
  }

  // Ein dunkler Gegenstand, den noch keine Figur hat (null: alle schon da)
  function beuteFuer(zustand, stand) {
    const frei = Object.keys(GEGENSTAENDE).filter((t) => !dabei(zustand.spieler).some((s) => (s.gesammelt || {})[t] > 0));
    return frei.length === 0 ? null : frei[Math.floor(zufallszahl((stand ^ 0x1c9b70f3) | 0).wert * frei.length)];
  }

  // === Fallen, liegen, wieder aufstehen ===

  // Nach allen Treffern eines Ticks: Wer noch aufstehen kann, bleibt am Boden liegen statt zu verschwinden.
  function fallen(gegner) {
    if (!gegner.some((g) => g.leben <= 0 && g.steht > 0 && !(g.liegt > 0))) return gegner;
    return gegner.map((g) => {
      if (g.leben > 0 || !(g.steht > 0) || g.liegt > 0) return g;
      const { lachen, zone, linien, zug, ...rest } = g;
      return { ...rest, leben: WERTE.liegtLeben, steht: g.steht - 1, liegt: WERTE.liegt, schutz: WERTE.liegtSchutz, verankert: true, phase: undefined, phaseTicks: 0, rueckstoss: null, richtung: null, brennt: undefined, gefroren: 0, flieht: 0 };
    });
  }
  // Ein Tick am Boden. Schimmelpilze in der Nähe beschleunigen das Aufstehen.
  function liegen(g, gegner) {
    const pilz = gegner.some((p) => p.typ === "pilz" && laengeXY(p.x - g.x, p.y - g.y) < WERTE.sporenNaehe);
    const liegt = g.liegt - (pilz ? 2 : 1), schutz = Math.max(0, (g.schutz || 0) - 1), blinken = Math.max(0, g.blinken - 1);
    if (liegt > 0) return { ...g, liegt, schutz, blinken };
    return { ...g, liegt: 0, schutz: 0, verankert: false, blinken, leben: Math.max(1, Math.ceil(g.voll * WERTE.erhebt)), aufstand: 1, aufmerksam: 600 };
  }

  // === Muster ===

  // Schimmelpilz: steht fest und legt der nächsten Figur alle abklingzeit Ticks eine Sporenwolke vor die Füße (eine Pfütze mit Vorlauf)
  function pilz(raum, g, typ, spieler) {
    const takt = (g.takt === undefined ? typ.erste : g.takt) - 1, ruhig = { x: g.x, y: g.y, verankert: true };
    if (takt > 0) return { ...ruhig, takt };
    const ziel = naechsteFigur(g, spieler);
    if (!ziel || laengeXY(ziel.x - g.x, ziel.y - g.y) > typ.reichweite) return { ...ruhig, takt: 20 };
    return { ...ruhig, takt: typ.abklingzeit, neuePfuetzen: [{ x: ziel.x, y: ziel.y, radius: typ.wolke, vor: typ.vorlauf, rest: typ.dauer, art: "sporen" }] };
  }

  // Der neue Angriff eines Endgegners (g.zusatz), ein Tick. Liefert { felder, geschosse, pfuetzen }.
  function zusatzSchritt(raum, g, spieler, zufall) {
    const Z = ZUSATZ[g.typ], a = g.zusatz, geschosse = [], pfuetzen = [];
    const lebende = spieler.filter(lebt);
    if (!Z || lebende.length === 0) return { felder: {}, geschosse, pfuetzen, zufall };
    const l = lebende[a.nr % lebende.length];
    if (a.vor > 1) return { felder: { zusatz: { ...a, vor: a.vor - 1 } }, geschosse, pfuetzen, zufall };
    const pause = Math.round(Z.alle * ((g.lebenMax || GEGNERTYPEN[g.typ].leben) * 0.5 > g.leben ? 0.7 : 1));
    if (a.vor === 1) { // jetzt schlägt er zu
      for (const o of a.orte || []) {
        const zx = Z.art === "echo" ? a.x : l.x, zy = Z.art === "echo" ? a.y : l.y, d = laengeXY(zx - o.x, zy - o.y);
        if (d > 0.5) geschosse.push({ x: o.x, y: o.y, vx: ((zx - o.x) / d) * Z.tempo, vy: ((zy - o.y) / d) * Z.tempo, radius: 0.16, schaden: 1, von: "gegner", muster: Z.art === "echo" ? "echo" : "sekunde" });
      }
      return { felder: { zusatz: { in: pause, nr: a.nr + 1 } }, geschosse, pfuetzen, zufall };
    }
    if (a.in > 1) return { felder: { zusatz: { ...a, in: a.in - 1 } }, geschosse, pfuetzen, zufall };
    if (g.schutz > 1 && g.typ !== "turmuhr") return { felder: {}, geschosse, pfuetzen, zufall }; // nicht mitten im Phasenwechsel (die Uhr ist fast immer geschützt)
    const zieh = () => { const w = zufallszahl(zufall); zufall = w.stand; return w.wert; };
    const imRaum = (x, y, r) => !stoesstAn(raum, x, y, r);
    if (Z.art === "faul") {
      for (let k = 0; k < Z.n; k++) {
        const x = l.x + (k === 0 ? 0 : (zieh() - 0.5) * 2 * Z.streuung), y = l.y + (k === 0 ? 0 : (zieh() - 0.5) * 2 * Z.streuung);
        if (imRaum(x, y, 0.3)) pfuetzen.push({ x, y, radius: Z.radius, vor: Z.vor + k * 8, rest: Z.dauer, art: "schimmel" });
      }
      return { felder: { zusatz: { in: pause + Z.vor, nr: a.nr + 1 } }, geschosse, pfuetzen, zufall };
    }
    if (Z.art === "nullstelle") {
      const start = 1.2 + zieh() * Z.schritt;
      for (let x = start; x < raum.breite - 1; x += Z.schritt) if (imRaum(x, l.y, 0.3)) pfuetzen.push({ x, y: l.y, radius: Z.radius, vor: Z.vor, rest: Z.dauer, art: "nullstelle" });
      return { felder: { zusatz: { in: pause + Z.vor, nr: a.nr + 1 } }, geschosse, pfuetzen, zufall };
    }
    const dreh = zieh(), orte = [], n = Z.n - (Z.luecke || 0);
    for (let k = 0; k < n; k++) {
      const w = (dreh + k / Z.n) * 2 * Math.PI, x = l.x + kosinus(w) * Z.radius, y = l.y + sinus(w) * Z.radius;
      if (imRaum(x, y, 0.2)) orte.push({ x, y });
    }
    return { felder: { zusatz: { ...a, in: 0, vor: Z.vor, x: l.x, y: l.y, orte } }, geschosse, pfuetzen, zufall };
  }

  // Die Schule selbst: Pause -> Angriff der Folge -> Pause ... Felder: phase, folgeNr, pause, angriff ({ art, vor, rest, ... }), ruf (Helfer, wie bei der Glocke), zielNr (im Koop reihum).
  function schule(raum, g, typ, spieler, ctx) {
    const maximum = g.lebenMax === undefined ? typ.leben : g.lebenMax, lebende = spieler.filter(lebt);
    let phase = "wach";
    for (const n of Object.keys(typ.phasen)) if (typ.phasen[n].unter !== undefined && g.leben < maximum * typ.phasen[n].unter) phase = n;
    const p = typ.phasen[phase], wechsel = g.phase !== undefined && g.phase !== phase;
    let zufall = ctx.zufall;
    const zieh = () => { const w = zufallszahl(zufall); zufall = w.stand; return w.wert; };
    let pause = g.pause === undefined ? typ.ersterAngriff : g.pause, angriff = g.angriff || null, folgeNr = g.folgeNr || 0, zielNr = g.zielNr || 0, ruf = g.ruf || null;
    let schutz = Math.max(0, (g.schutz || 0) - 1);
    const geschosse = [], neueGegner = [], neuePfuetzen = [];
    if (wechsel) { schutz = typ.schutzDauer; angriff = null; pause = typ.schutzDauer; ruf = null; folgeNr = 0; }

    // Die Richtungen der Zungen: eine auf die Figur, weitere daneben
    const zungenAuf = (l) => {
      const d = laengeXY(l.x - g.x, l.y - g.y) || 1, ux = (l.x - g.x) / d, uy = Math.max(0.12, (l.y - g.y) / d), n = laengeXY(ux, uy), seite = zieh() < 0.5 ? -0.55 : 0.55;
      return Array.from({ length: p.zungen }, (_, k) => {
        const a = p.zungen === 1 ? 0 : p.zungen === 2 ? k * seite : (k - 1) * 0.6, c = kosinus(a), w = sinus(a);
        return { ux: (ux * c - uy * w) / n, uy: (ux * w + uy * c) / n };
      }).filter((u) => u.uy > 0.05);
    };
    let lampeIn = p.dauer ? Math.max(0, (g.lampeIn === undefined ? p.dauer : g.lampeIn) - 1) : 0;
    if (p.dauer && lampeIn === 0 && schutz === 0 && lebende.length > 0) {
      const s = lebende[folgeNr % lebende.length];
      neuePfuetzen.push({ x: s.x, y: s.y, radius: typ.lampeRadius, vor: typ.lampeVorlauf, rest: typ.lampeDauer, art: "lampe" });
      lampeIn = p.dauer;
    }

    if (ruf) {
      ruf = { ...ruf, ticks: ruf.ticks - 1 };
      if (ruf.ticks <= 0) {
        let platz = typ.maxHelfer - ctx.helfer;
        for (const o of ruf.orte) if (platz > 0 && lebende.every((s) => laengeXY(s.x - o.x, s.y - o.y) >= typ.helferAbstand * 0.6)) { neueGegner.push({ ...o, felder: { traege: 1, untot: true } }); platz--; }
        ruf = null;
      }
    }

    if (angriff) {
      if (angriff.vor > 0) angriff = { ...angriff, vor: angriff.vor - 1 };
      else {
        if (angriff.art === "papier" && angriff.rest % p.takt === 0 && angriff.rest > 0) { // eine Reihe Papier von oben, die Lücke wandert
          for (let x = 1.4; x < raum.breite - 1.2; x += 0.86) {
            if (laengeXY(x - angriff.luecke, 0) < p.luecke / 2) continue;
            if (lebende.some((s) => laengeXY(s.x - x, s.y - OBEN - 0.4) < 1.2)) continue; // nie direkt auf eine Figur
            geschosse.push({ x, y: OBEN + 0.4, vx: 0, vy: p.tempo, radius: typ.geschossRadius, schaden: typ.schaden, von: "gegner", muster: "papier" });
          }
          const weiter = angriff.luecke + angriff.hin * 2.3;
          angriff = weiter < 3 || weiter > raum.breite - 3 ? { ...angriff, hin: -angriff.hin, luecke: angriff.luecke - angriff.hin * 2.3 } : { ...angriff, luecke: weiter };
        }
        angriff = { ...angriff, rest: angriff.rest - 1 };
        if (angriff.rest <= 0) {
          if (angriff.art === "zunge" && angriff.nach > 0 && lebende.length > 0) angriff = { art: "zunge", vor: typ.zungeNach, rest: typ.zungeDauer, nach: angriff.nach - 1, zungen: zungenAuf(lebende[zielNr % lebende.length]) };
          else { angriff = null; pause = p.pause; }
        }
      }
    } else if (schutz === 0 && lebende.length > 0) {
      pause -= 1;
      if (pause <= 0) {
        const art = p.folge[folgeNr % p.folge.length], l = lebende[zielNr % lebende.length];
        folgeNr += 1;
        zielNr += 1;
        if (art === "zunge") {
          angriff = { art, vor: typ.zungeVorlauf, rest: typ.zungeDauer, nach: p.nach, zungen: zungenAuf(l) };
        } else if (art === "papier") {
          angriff = { art, vor: typ.papierVorlauf, rest: p.takt * p.reihen, luecke: Math.max(3, Math.min(raum.breite - 3, l.x + (zieh() - 0.5) * 4)), hin: zieh() < 0.5 ? -1 : 1 };
        } else if (art === "lampen") {
          const zahl = p.lampen + lebende.length - 1;
          for (let k = 0; k < zahl; k++) {
            const s = k < lebende.length ? lebende[k] : null;
            neuePfuetzen.push({ x: s ? s.x : 2 + zieh() * (raum.breite - 4), y: s ? s.y : 4.4 + zieh() * (raum.hoehe - 6.2), radius: typ.lampeRadius, vor: typ.lampeVorlauf + k * 9, rest: typ.lampeDauer, art: "lampe" });
          }
          angriff = { art, vor: typ.lampeVorlauf, rest: typ.lampeDauer + zahl * 9 };
        } else if (art === "waende") angriff = { art, vor: typ.randVorlauf, rest: typ.randDauer };
        else { // spinde
          const orte = [];
          for (let n = 0; n < 12 && orte.length < Math.min(2 + (lebende.length > 2 ? 1 : 0), typ.maxHelfer - ctx.helfer); n++) {
            const o = { typ: zieh() < 0.5 ? "lauerer" : "schatten", x: (zieh() < 0.5 ? 1.7 : raum.breite - 1.7), y: 4.5 + Math.floor(zieh() * 5) };
            if (lebende.every((s) => laengeXY(s.x - o.x, s.y - o.y) >= typ.helferAbstand) && orte.every((q) => laengeXY(q.x - o.x, q.y - o.y) > 1.2)) orte.push(o);
          }
          if (orte.length > 0) ruf = { ticks: typ.rufVorlauf, orte };
          pause = Math.round(p.pause * 0.6);
        }
      }
    }
    return { x: g.x, y: g.y, verankert: true, phase, schutz, pause, angriff, folgeNr, zielNr, ruf, lampeIn, geschosse, neueGegner, neuePfuetzen, zufall };
  }
  // Was an der Schule gerade weh tut (Kreise wie bei gefahrZonen im Kern): die Zunge und die Wände
  function schuleZonen(g, breite = RAUM[0].length, hoehe = RAUM.length) {
    const a = g.angriff, typ = TYPEN.schule, zonen = [];
    if (!a || a.vor > 0) return zonen;
    if (a.art === "zunge") for (const u of a.zungen) for (let d = 1; d <= typ.zungeLaenge; d += typ.zungeAbstand) zonen.push({ x: g.x + u.ux * d, y: g.y + u.uy * d, radius: typ.zungeRadius });
    if (a.art === "waende") {
      const r = (typ.randBreite - 1) / 2;
      for (let y = OBEN + r; y < hoehe - 1; y += 0.9) zonen.push({ x: 1 + r, y, radius: r }, { x: breite - 1 - r, y, radius: r });
    }
    return zonen;
  }

  return { WERTE, TYPEN, ZUSATZ, GEGENSTAENDE, RAUM, MAUL, haerte, verwandle, beuteFuer, fallen, liegen, zusatzSchritt, schuleZonen, muster: { pilz, schule } };
};

if (typeof module !== "undefined") module.exports = dunkelKern;
