// Ton (#49): Soundeffekte. Reine Funktion `ereignisse(vorher, nachher)` erkennt aus dem Vergleich zweier Kern-Zustände, welche Töne spielen
// (der Kern bleibt unverändert, Gleichlauf!); `abspieler` spielt sie (Pool je Ton, Drosselung, stumm/Lautstärke, erst nach der ersten Eingabe).
// Funktioniert aus file:// (vorgeladene Audio-Objekte, kein fetch). Fehlt eine Datei, bleibt es für diesen Ton still.
const Ton = (function () {
  const SCHLUESSEL = "schulschluss-ton";
  const ORDNER = "ton/";
  // Tonname → kürzester Abstand zwischen zwei Abspielungen in ms (Drosselung gegen Klangbrei in der Bullet-Hell)
  const ABSTAND = { wurf: 110, schlag: 110, treffer_gegner: 220, gegner_besiegt: 120, treffer_figur: 250, aufstieg: 600,
    gegenstand: 120, muenze: 60, kauf: 300, tuer: 600, glocke: 800, ballmaschine: 450, rolle: 300,
    // Schule 3 (#77): Turmuhr (Zeiger-Strahl beginnt, Glocke schlägt auf, Klappe auf/zu), Reagenzglas platzt, Bücherstapel kippt, Notenblatt wirft
    uhr_strahl: 500, glocke_schlag: 250, klappe: 400, glas_platzt: 200, buecher_kippen: 250, note: 180,
    // #70: Synergien mit aktiven Gegenständen (Ton ton/<id>.mp3, ein Ton beim Beginn der Wirkung)
    wirbelSchwamm: 400, sammelschlag: 400, eisfarbe: 400, blendstrahl: 400 };
  const TOENE = Object.keys(ABSTAND);
  const POOL = 3; // so viele Audio-Objekte je Ton: überlappendes Abspielen
  const BOSSE = ["schulglocke", "ballmaschine", "turmuhr"]; // Endgegner (haben Phasen mit Namen; andere Gegner haben auch "phase", aber für Anlauf/Angriff)
  const BALL_MUSTER = ["ball", "netz", "netzquer"];

  const zaehle = (liste, wo) => liste.filter(wo).length;

  // Welche Töne gehören zum Übergang vorher → nachher? Liste ohne Doppelte, in fester Reihenfolge von TOENE; bei Leerlauf leer.
  function ereignisse(vorher, nachher) {
    const aus = [];
    if (!vorher || !nachher || vorher === nachher) return aus;
    if (["titel", "vorbei", "sieg"].includes(vorher.phase) || (nachher.tick !== undefined && vorher.tick !== undefined && nachher.tick < vorher.tick)) return aus; // neuer Lauf, kein Ereignis
    const da = new Set();
    const k = Math.min(vorher.spieler.length, nachher.spieler.length);
    for (let n = 0; n < k; n++) {
      const v = vorher.spieler[n], s = nachher.spieler[n];
      if ((s.abklingzeitWurf || 0) > (v.abklingzeitWurf || 0)) da.add("wurf");
      if (s.schlag && (!v.schlag || s.schlag.ticksRest > v.schlag.ticksRest)) da.add("schlag");
      if ((s.rolle || 0) > 0 && !((v.rolle || 0) > 0)) da.add("rolle"); // #53: Rolle beginnt
      if (v.umschlagWeg && !s.umschlagWeg && (s.synergien || []).includes("doppelterUmschlag") && !(s.umschlagLaedt > 0)) da.add("doppelterUmschlag"); // #67: der Umschlag hat sich wieder aufgeladen
      if (s.herzen < v.herzen) da.add("treffer_figur");
      if (s.stufe > v.stufe) da.add("aufstieg");
      if ((s.muenzen || 0) > (v.muenzen || 0)) da.add("muenze"); // #45: Münze aufgehoben
      if ((s.muenzen || 0) < (v.muenzen || 0)) da.add("kauf"); // #45: im Kiosk gekauft
    }
    const gleicherRaum = vorher.stockwerk && nachher.stockwerk && vorher.stockwerk.aktuell === nachher.stockwerk.aktuell
      && vorher.ebene === nachher.ebene && vorher.schule === nachher.schule;
    if (gleicherRaum) {
      for (const g of vorher.gegner) {
        if (g.leben <= 0) continue;
        const jetzt = nachher.gegner.find((h) => h.id === g.id);
        if (!jetzt || jetzt.leben <= 0) da.add("gegner_besiegt");
        else if (jetzt.leben < g.leben) da.add("treffer_gegner");
        if (jetzt && BOSSE.includes(g.typ) && g.phase !== undefined && jetzt.phase !== undefined && jetzt.phase !== g.phase) da.add("glocke");
      }
      if (vorher.gegenstaende.some((d) => d.typ !== "muenze" && !nachher.gegenstaende.some((e) => e.id === d.id))) da.add("gegenstand");
      if (vorher.raum.tuerenZu && !nachher.raum.tuerenZu) da.add("tuer");
      const baelle = (z) => zaehle(z.geschosse, (b) => b.von === "gegner" && BALL_MUSTER.includes(b.muster));
      if (baelle(nachher) > baelle(vorher)) da.add("ballmaschine");
      // Schule 3 (#77)
      // Synergien (#67 Teil A): Farbfleck-Knall, Bumerang auf dem Rückweg, Gegner neu festgeklebt
      const flecken = (z) => zaehle(z.knalle || [], (k) => k.art === "farbfleck");
      if (flecken(nachher) > flecken(vorher)) da.add("farbenfleck");
      const rueck = (z) => zaehle(z.geschosse, (b) => b.syn && b.syn.includes("rueckbahn") && b.bumerang && b.bumerang.rueck);
      if (rueck(nachher) > rueck(vorher)) da.add("rueckbahn");
      const kleber = nachher.spieler.some((q) => (q.synergien || []).includes("klebepfuetze"));
      if (kleber && nachher.gegner.some((g) => g.fest > 0 && !(vorher.gegner.find((h) => h.id === g.id) || {}).fest)) da.add("klebepfuetze");
      const noten = (z) => zaehle(z.geschosse, (b) => b.von === "gegner" && b.muster === "note");
      if (noten(nachher) > noten(vorher)) da.add("note");
      // #70: Synergien mit aktiven Gegenständen beginnen zu wirken (gestauter Zug, Marke des Sammelschlags, gefärbter Frost, Blendstrahl)
      if (nachher.gegner.some((g) => g.zug && g.zug.wirbel && !(vorher.gegner.find((h) => h.id === g.id) || {}).zug)) da.add("wirbelSchwamm");
      if ((nachher.objekte || []).filter((o) => o.sammel).length > (vorher.objekte || []).filter((o) => o.sammel).length) da.add("sammelschlag");
      if (nachher.gegner.some((g) => g.eis > 0 && !((vorher.gegner.find((h) => h.id === g.id) || {}).eis > 0))) da.add("eisfarbe");
      if ((nachher.strahlen || []).filter((st) => st.blend).length > (vorher.strahlen || []).filter((st) => st.blend).length) da.add("blendstrahl");
      const altePfuetzen = vorher.pfuetzen || [];
      if ((nachher.pfuetzen || []).some((p) => !altePfuetzen.some((q) => q.x === p.x && q.y === p.y))) da.add("glas_platzt");
      for (const g of nachher.gegner) {
        const v = vorher.gegner.find((h) => h.id === g.id);
        if (!v) continue;
        if (g.typ === "buecherstapel" && g.phase === "kippen" && v.phase !== "kippen") da.add("buecher_kippen");
        if (g.typ !== "turmuhr") continue;
        const strahl = (u) => ((u.angriff && u.angriff.haende) || []).some((h) => h.vor <= 0);
        if (strahl(g) && !strahl(v)) da.add("uhr_strahl");
        if ((g.glocken || []).some((b) => b.vor <= 0 && (v.glocken || []).some((a) => a.x === b.x && a.y === b.y && a.vor > 0))) da.add("glocke_schlag");
        if (g.schutz !== undefined && v.schutz !== undefined && g.schutz !== v.schutz) da.add("klappe");
      }
    }
    return TOENE.filter((t) => da.has(t));
  }

  // Der Abspieler. `umgebung` (für Tests austauschbar): neuesAudio(url) → Audio-Objekt, jetzt() → Millisekunden, speicher → localStorage oder null.
  function abspieler(umgebung) {
    const neuesAudio = umgebung.neuesAudio, jetzt = umgebung.jetzt, speicher = umgebung.speicher || null;
    const zustand = { stumm: false, lautstaerke: 0.6, entsperrt: false };
    try {
      const alt = speicher ? JSON.parse(speicher.getItem(SCHLUESSEL)) : null;
      if (alt && typeof alt === "object") {
        zustand.stumm = alt.stumm === true;
        if (typeof alt.lautstaerke === "number" && alt.lautstaerke >= 0 && alt.lautstaerke <= 1) zustand.lautstaerke = alt.lautstaerke;
      }
    } catch (fehler) { /* kaputter Eintrag: Standard */ }
    const pools = {};
    const letzte = {};
    for (const name of TOENE) {
      try {
        const liste = [];
        for (let n = 0; n < POOL; n++) {
          const pfad = ORDNER + name + ".mp3";
          const a = neuesAudio((typeof window !== "undefined" && window.EINGEBETTET && window.EINGEBETTET[pfad]) || pfad); // Einzeldatei: Ton als data:-Adresse
          if (a && a.addEventListener) a.addEventListener("error", () => { a.defekt = true; });
          liste.push(a);
        }
        pools[name] = { liste, nr: 0 };
      } catch (fehler) { pools[name] = null; }
    }
    function merken() {
      try { if (speicher) speicher.setItem(SCHLUESSEL, JSON.stringify({ stumm: zustand.stumm, lautstaerke: zustand.lautstaerke })); } catch (fehler) { /* ohne Speichern weiter */ }
    }
    function spiele(name) {
      const pool = pools[name];
      if (!zustand.entsperrt || zustand.stumm || zustand.lautstaerke <= 0 || !pool) return false;
      const t = jetzt();
      if (letzte[name] !== undefined && t - letzte[name] < ABSTAND[name]) return false; // gedrosselt
      for (let n = 0; n < POOL; n++) { // nächstes freies Objekt (nicht defekt), reihum
        const a = pool.liste[(pool.nr + n) % POOL];
        if (!a || a.defekt) continue;
        pool.nr = (pool.nr + n + 1) % POOL;
        try {
          a.volume = zustand.lautstaerke;
          a.currentTime = 0;
          const p = a.play();
          if (p && p.catch) p.catch(() => { a.defekt = true; }); // Datei fehlt oder Browser lehnt ab: still
        } catch (fehler) { a.defekt = true; }
        letzte[name] = t;
        return true;
      }
      return false;
    }
    const lauter = (d) => { zustand.lautstaerke = Math.max(0, Math.min(1, Math.round((zustand.lautstaerke + d) * 10) / 10)); merken(); return hinweis(); };
    const hinweis = () => (zustand.stumm ? "Ton aus (M)" : "Ton: " + Math.round(zustand.lautstaerke * 100) + " %");
    return {
      zustand,
      spiele,
      abspielen(namen) { let n = 0; for (const name of namen) if (spiele(name)) n++; return n; },
      entsperren() { zustand.entsperrt = true; },
      stummUmschalten() { zustand.stumm = !zustand.stumm; merken(); return hinweis(); },
      lauter() { zustand.stumm = false; return lauter(0.1); },
      leiser() { return lauter(-0.1); },
      hinweis,
    };
  }

  // Im Browser: Abspieler anlegen, auf Eingaben und Tasten (M, + / −) hören, Hinweis kurz einblenden. Liefert den Abspieler (oder null ohne Audio).
  function starten(fenster) {
    if (typeof fenster.Audio === "undefined") return null;
    let speicher = null;
    try { speicher = fenster.localStorage; } catch (fehler) { speicher = null; }
    const a = abspieler({ neuesAudio: (url) => { const x = new fenster.Audio(url); x.preload = "auto"; return x; }, jetzt: () => Date.now(), speicher });
    const dok = fenster.document;
    let kasten = null, zeit = null;
    function zeige(text) {
      if (!dok || !dok.body) return;
      if (!kasten) {
        kasten = dok.createElement("div");
        kasten.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:5;padding:8px 18px;border-radius:10px;" +
          "background:rgba(20,22,28,0.85);color:#fff;font:bold 1.1rem sans-serif;pointer-events:none;display:none";
        dok.body.appendChild(kasten);
      }
      kasten.textContent = text;
      kasten.style.display = "block";
      fenster.clearTimeout(zeit);
      zeit = fenster.setTimeout(() => { kasten.style.display = "none"; }, 1400);
    }
    const frei = () => a.entsperren();
    for (const art of ["keydown", "pointerdown", "touchstart"]) fenster.addEventListener(art, frei, true);
    fenster.addEventListener("keydown", (e) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === "KeyM") zeige(a.stummUmschalten());
      else if (e.key === "+" || e.code === "NumpadAdd") zeige(a.lauter());
      else if (e.key === "-" || e.code === "NumpadSubtract") zeige(a.leiser());
    });
    return a;
  }

  return { SCHLUESSEL, TOENE, ABSTAND, ereignisse, abspieler, starten };
})();

if (typeof module !== "undefined") module.exports = Ton;
