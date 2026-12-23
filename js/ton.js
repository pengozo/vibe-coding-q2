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
    // Synergien (#67, #70): Ton ton/<id>.mp3 beim Auslösen; was oft auslöst (Fächer, Rückbahn, Magnet-Kreis), hat einen großen Abstand gegen Dauerfeuer
    doppelterUmschlag: 600, magnetKreis: 1200, farbenfleck: 400, helferFaecher: 1500, rueckbahn: 1000, klebepfuetze: 800,
    paradeNavi: 400, alarmwelle: 800, konfettiFoto: 800,
    wirbelSchwamm: 800, sammelschlag: 800, eisfarbe: 800, blendstrahl: 800,
    ereignis_feueralarm: 1500, ereignis_stromausfall: 1500, ereignis_vertretung: 1500, ereignis_gewischt: 1500, ereignis_hitzefrei: 1500, // Raumereignisse (#104, #112)
    untot_auf: 500, knochen: 200, schule_bruell: 900, zunge: 250, lampe_klirrt: 200, aufwachen: 3000, // Dark Mode (#113)
    rassel: 300 }; // Easy Mode (#83): leises Baby-Rasseln beim Umschalten auf dem Titel
  const TOENE = Object.keys(ABSTAND);
  const POOL = 3; // so viele Audio-Objekte je Ton: überlappendes Abspielen
  const BOSSE = ["schulglocke", "ballmaschine", "turmuhr", "funktionator", "schule"]; // Endgegner (haben Phasen mit Namen; andere Gegner haben auch "phase", aber für Anlauf/Angriff)
  const BALL_MUSTER = ["ball", "netz", "netzquer"];

  const zaehle = (liste, wo) => liste.filter(wo).length;

  // Synergien (#67, #70), nur im selben Raum: woran man am Zustand sieht, dass eine Synergie gerade ausgelöst hat (Felder setzt der Kern dafür an Flieger, Gegner, Zonen und Gegenstände).
  function synergieTon(vorher, nachher, da) {
    const mehr = (liste, wo) => zaehle(nachher[liste] || [], wo) > zaehle(vorher[liste] || [], wo); // gibt es nachher mehr solche?
    const war = (g) => vorher.gegner.find((h) => h.id === g.id) || {};
    for (let n = 0; n < Math.min(vorher.spieler.length, nachher.spieler.length); n++) {
      if (vorher.spieler[n].umschlagLaedt > 0 && !(nachher.spieler[n].umschlagLaedt > 0)) da.add("doppelterUmschlag"); // der Umschlag hat sich wieder aufgeladen
    }
    if (mehr("gegenstaende", (d) => d.kreis)) da.add("magnetKreis");
    if (mehr("knalle", (k) => k.art === "farbfleck")) da.add("farbenfleck");
    if (mehr("geschosse", (b) => b.helferFaecher)) da.add("helferFaecher");
    if (mehr("geschosse", (b) => b.syn && b.syn.includes("rueckbahn") && b.bumerang && b.bumerang.rueck)) da.add("rueckbahn");
    if (mehr("zonen", (z) => z.kleb)) da.add("klebepfuetze"); // eine klebende Zone liegt neu
    if (mehr("geschosse", (b) => b.abgelenkt && b.lenkt)) da.add("paradeNavi");
    if (mehr("geschosse", (b) => b.doppelKonfetti)) da.add("konfettiFoto");
    if (nachher.gegner.some((g) => g.zug && g.zug.wirbel && !war(g).zug)) da.add("wirbelSchwamm");
    if (mehr("objekte", (o) => o.sammel)) da.add("sammelschlag");
    if (nachher.gegner.some((g) => g.eis > 0 && !(war(g).eis > 0))) da.add("eisfarbe");
    if (mehr("strahlen", (st) => st.blend)) da.add("blendstrahl");
  }

  // Dark Mode (#113): jemand steht wieder auf, Knochen fliegen, Lampen fallen, die Schule brüllt und schlägt zu
  function dunkelTon(vorher, nachher, da) {
    if (!nachher.dunkel) return;
    for (const g of nachher.gegner) {
      const v = vorher.gegner.find((h) => h.id === g.id);
      if (!v) continue;
      if (v.liegt > 0 && !(g.liegt > 0)) da.add("untot_auf");
      if (g.typ !== "schule") continue;
      const zunge = (u) => !!u.angriff && u.angriff.art === "zunge" && !(u.angriff.vor > 0), ruft = (u) => !!u.ruf || (!!u.angriff && u.angriff.art === "waende");
      if (zunge(g) && !zunge(v)) da.add("zunge");
      if (ruft(g) && !ruft(v) || g.phase !== v.phase) da.add("schule_bruell");
    }
    const fliegt = (z, m) => zaehle(z.geschosse, (b) => b.von === "gegner" && b.muster === m), faellt = (z, vor) => zaehle(z.pfuetzen || [], (p) => p.art === "lampe" && (vor ? p.vor > 0 : !(p.vor > 0)));
    if (fliegt(nachher, "knochen") > fliegt(vorher, "knochen")) da.add("knochen");
    if (fliegt(nachher, "papier") > fliegt(vorher, "papier")) da.add("note");
    if (fliegt(nachher, "echo") > fliegt(vorher, "echo") || fliegt(nachher, "sekunde") > fliegt(vorher, "sekunde")) da.add("klappe");
    if (faellt(nachher, false) > 0 && faellt(nachher, true) < faellt(vorher, true)) da.add("lampe_klirrt");
  }

  // Welche Töne gehören zum Übergang vorher → nachher? Liste ohne Doppelte, in fester Reihenfolge von TOENE; bei Leerlauf leer.
  function ereignisse(vorher, nachher) {
    const aus = [];
    if (!vorher || !nachher || vorher === nachher) return aus;
    if (nachher.szene && !vorher.szene) return ["aufwachen"]; // #113: der Dark Mode beginnt
    if (vorher.phase === "titel" && nachher.phase === "titel" && (vorher.modus || "normal") !== (nachher.modus || "normal")) return ["rassel"]; // #83: Easy Mode umgeschaltet
    if (["titel", "vorbei", "sieg"].includes(vorher.phase) || (nachher.tick !== undefined && vorher.tick !== undefined && nachher.tick < vorher.tick)) return aus; // neuer Lauf, kein Ereignis
    const da = new Set();
    const k = Math.min(vorher.spieler.length, nachher.spieler.length);
    for (let n = 0; n < k; n++) {
      const v = vorher.spieler[n], s = nachher.spieler[n];
      if ((s.abklingzeitWurf || 0) > (v.abklingzeitWurf || 0)) da.add("wurf");
      if (s.schlag && (!v.schlag || s.schlag.ticksRest > v.schlag.ticksRest)) da.add("schlag");
      if ((s.rolle || 0) > 0 && !((v.rolle || 0) > 0)) da.add("rolle"); // #53: Rolle beginnt
      if ((s.wellen || 0) > (v.wellen || 0)) da.add("alarmwelle"); // #67: der Notfallknopf hat mit der Trillerpfeife eine Welle ausgelöst
      if (s.herzen < v.herzen && !s.raus) da.add("treffer_figur");
      if (s.stufe > v.stufe) da.add("aufstieg");
      if ((s.muenzen || 0) > (v.muenzen || 0)) da.add("muenze"); // #45: Münze aufgehoben
      if ((s.muenzen || 0) < (v.muenzen || 0)) da.add("kauf"); // #45: im Kiosk gekauft
    }
    const e = nachher.ereignis, a = vorher.ereignis; // Raumereignis (#104): beginnt (jedes hat seinen Ton) oder ist geschafft
    if (e && e.stufe === "laeuft" && !(a && a.stufe === "laeuft")) da.add("ereignis_" + e.art);
    if (e && a && e.stufe === "geschafft" && a.stufe === "laeuft") da.add("kauf");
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
      const noten = (z) => zaehle(z.geschosse, (b) => b.von === "gegner" && b.muster === "note");
      if (noten(nachher) > noten(vorher)) da.add("note");
      const ziffern = (z) => zaehle(z.geschosse, (b) => b.von === "gegner" && b.muster === "ziffer");
      if (ziffern(nachher) > ziffern(vorher)) da.add("ballmaschine"); // #117: Ziffern des Funktionators
      synergieTon(vorher, nachher, da); // #67, #70
      dunkelTon(vorher, nachher, da); // #113
      const altePfuetzen = vorher.pfuetzen || [];
      if ((nachher.pfuetzen || []).some((p) => !p.art && !altePfuetzen.some((q) => q.x === p.x && q.y === p.y))) da.add("glas_platzt");
      for (const g of nachher.gegner) {
        const v = vorher.gegner.find((h) => h.id === g.id);
        if (!v) continue;
        if (g.typ === "buecherstapel" && g.phase === "kippen" && v.phase !== "kippen") da.add("buecher_kippen");
        if (g.typ === "funktionator" && g.angriff && g.angriff.stufe === "laser" && !(v.angriff && v.angriff.stufe === "laser")) da.add("uhr_strahl"); // #85: der Laser beginnt (Ton des Zeiger-Strahls)
        if (g.typ === "funktionator") { // #97: Teleport (Sprung), Explosion der Fläche, Abzug beim Ableiten bis 0 (vorhandene Töne)
          if (Math.abs(g.x - v.x) + Math.abs(g.y - v.y) > 1) da.add("rueckbahn");
          if (g.angriff && g.angriff.flaeche && g.angriff.knall > 0 && !(v.angriff && v.angriff.knall > 0)) da.add("alarmwelle");
          if (g.abgeleitet > 0 && !(v.abgeleitet > 0)) da.add("klappe");
          if (g.angriff && g.angriff.gewaehlt && !(v.angriff && v.angriff.gewaehlt)) da.add(g.angriff.selbst ? "gegenstand" : "klappe"); // #117: eine Zahl ist eingesetzt
          if (g.angriff && g.angriff.stufe === "muede" && !(v.angriff && v.angriff.stufe === "muede")) da.add("glocke"); // die Klausur ist vorbei
        }
        if (g.typ === "leuchtkern" && g.leben < v.leben) da.add("note"); // #97: ein Treffer leitet ab
        if (g.typ !== "turmuhr") continue;
        const strahl = (u) => ((u.angriff && u.angriff.haende) || []).some((h) => h.vor <= 0);
        if (strahl(g) && !strahl(v)) da.add("uhr_strahl");
        if ((g.glocken || []).some((b) => b.vor <= 0 && (v.glocken || []).some((a) => a.x === b.x && a.y === b.y && a.vor > 0))) da.add("glocke_schlag");
        if ((v.ringe || []).some((r) => r.vor <= 1)) da.add("glocke_schlag"); // Stundenschlag (#88): der angekündigte Ring fliegt los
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
