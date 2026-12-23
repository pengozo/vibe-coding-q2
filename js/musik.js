// Musik (#50): Hintergrundmusik. Reine Funktion `stueckFuer(zustand)` sagt, welches Stück gehört (Name oder null);
// `abspieler` blendet per Lautstärke-Rampe über (ein Audio je Stück, kein WebAudio). Der Kern bleibt unberührt (Gleichlauf).
// Stumm (M) gehört dem Ton-Abspieler (js/ton.js) und wird nur gelesen. Läuft aus file://; fehlt eine Datei, bleibt es still.
const Musik = (function () {
  const SCHLUESSEL = "schulschluss-musik";
  const ORDNER = "ton/musik/";
  const SCHLEIFEN = ["schule1", "schule2", "schule3", "mathe_finale", "boss_glocke", "boss_ballmaschine", "boss_turmuhr", "boss_funktionator", "nachsitzen", "boss_schule"];
  // Der Sieg kommt nur noch nach Schule 3 (#74): dann spielt "sieg_schulschluss" (#77). "sieg" bleibt als Rückfall, falls die neue Datei fehlt.
  const JINGLES = ["sieg_schulschluss", "sieg", "vorbei"]; // spielen einmal, danach Stille
  const STUECKE = SCHLEIFEN.concat(JINGLES);
  const BOSS_STUECK = { schulglocke: "boss_glocke", ballmaschine: "boss_ballmaschine", turmuhr: "boss_turmuhr", funktionator: "boss_funktionator", schule: "boss_schule" }; // Turmuhr (#76, Musik #77), Funktionator (#85, Musik #112)
  // Fehlt die Datei eines Stücks (oder ist es in der Einzeldatei nicht eingebettet), spielt dieses vorhandene Stück
  const RUECKFALL = { mathe_finale: "schule3", boss_funktionator: "boss_ballmaschine", schule3: "schule2", boss_turmuhr: "boss_glocke", sieg_schulschluss: "sieg", nachsitzen: "mathe_finale~", boss_schule: "boss_funktionator~" };
  const SCHULE_STUECK = ["schule1", "schule2", "schule3", "mathe_finale"]; // die vierte ist das Mathe-Finale
  const BLENDE_MS = 800; // Dauer einer vollen Überblendung (Lautstärke 0 → Ziel)
  const PAUSE_FAKTOR = 0.3; // Pause dämpft auf 30 %
  const STANDARD = 0.35;

  // Dark Mode (#113): ein Name mit "~" am Ende ist dasselbe Stück langsamer und tiefer, wie von einer ausgeleierten Kassette.
  const LEIERN = 0.8;
  const datei = (name) => name.replace(/~$/, "");
  function stueckDunkel(z) {
    const s = stueckHell(z);
    if (!z.dunkel || !s || JINGLES.includes(s) || s === "boss_schule") return s;
    if (z.szene) return "nachsitzen";
    if (z.dunkel.ende) return "nachsitzen"; // die Schule ist besiegt
    return SCHULE_STUECK.includes(s) && z.schule !== 1 ? "nachsitzen" : s + "~";
  }

  // Welches Stück gehört zum Zustand? Titel: still (Entscheidung: der Titel bleibt ruhig, die Musik beginnt mit dem Lauf).
  function stueckHell(z) {
    if (!z || z.phase === "titel") return null;
    if (z.phase === "vorbei") return "vorbei";
    if (z.phase === "sieg") return "sieg_schulschluss";
    if (!(z.ruhe > 0)) {
      for (const g of z.gegner || []) if (g.leben > 0 && BOSS_STUECK[g.typ]) return BOSS_STUECK[g.typ];
    }
    return SCHULE_STUECK[Math.min(z.schule || 0, SCHULE_STUECK.length - 1)];
  }

  const stueckFuer = (z) => (z && z.dunkel ? stueckDunkel(z) : stueckHell(z));

  // umgebung: neuesAudio(url), speicher (localStorage oder null), stumm() → bool (aus dem Ton-Abspieler).
  function abspieler(umgebung) {
    const neuesAudio = umgebung.neuesAudio, speicher = umgebung.speicher || null, stumm = umgebung.stumm || (() => false);
    const zustand = { lautstaerke: STANDARD, entsperrt: false };
    try {
      const alt = speicher ? JSON.parse(speicher.getItem(SCHLUESSEL)) : null;
      if (alt && typeof alt.lautstaerke === "number" && alt.lautstaerke >= 0 && alt.lautstaerke <= 1) zustand.lautstaerke = alt.lautstaerke;
    } catch (fehler) { /* kaputter Eintrag: Standard */ }
    const stuecke = {}; // Name → { audio, vol, defekt, warte } (Audio erst beim ersten Bedarf angelegt)
    function hole(name) {
      if (stuecke[name]) return stuecke[name];
      const s = { audio: null, vol: 0, defekt: false, warte: 0 };
      try {
        const a = neuesAudio(ORDNER + datei(name) + ".mp3");
        a.loop = SCHLEIFEN.includes(datei(name));
        if (datei(name) !== name) { a.preservesPitch = false; a.defaultPlaybackRate = a.playbackRate = LEIERN; } // #113
        a.volume = 0;
        if (a.addEventListener) a.addEventListener("error", () => { s.defekt = true; });
        s.audio = a;
      } catch (fehler) { s.defekt = true; }
      stuecke[name] = s;
      return s;
    }
    function merken() {
      try { if (speicher) speicher.setItem(SCHLUESSEL, JSON.stringify({ lautstaerke: zustand.lautstaerke })); } catch (fehler) { /* ohne Speichern weiter */ }
    }
    let aktuell = null;
    // Ein Schritt (einmal je Bild): Ziel-Lautstärken setzen, Rampe um dt ms weiterlaufen lassen, Wiedergabe starten/anhalten.
    function schritt(stueck, pause, dt) {
      if (stueck && RUECKFALL[stueck] && stuecke[stueck] && stuecke[stueck].defekt) stueck = RUECKFALL[stueck];
      if (stueck !== aktuell) {
        aktuell = stueck;
        if (stueck && JINGLES.includes(stueck) && zustand.entsperrt) { const s = hole(stueck); if (s.audio) try { s.audio.currentTime = 0; } catch (fehler) { /* noch nicht lesbar */ } s.neu = true; }
      }
      const laut = zustand.entsperrt && !stumm() ? zustand.lautstaerke * (pause ? PAUSE_FAKTOR : 1) : 0;
      const stufe = dt / BLENDE_MS * Math.max(zustand.lautstaerke, 0.01); // so schnell, dass der volle Hub in BLENDE_MS geschafft ist
      for (const name of Object.keys(stuecke).concat(stueck && !stuecke[stueck] && zustand.entsperrt ? [stueck] : [])) {
        const s = hole(name);
        if (s.defekt && s.audio && !s.audio.paused) { try { s.audio.pause(); } catch (fehler) { /* egal */ } }
        if (s.audio && s.audio.fehlt) s.defekt = true; // Nachladen gescheitert (#114)
        if (s.defekt || !s.audio || s.audio.wartet) continue;
        const ziel = name === stueck ? laut : 0;
        s.vol = s.vol < ziel ? Math.min(ziel, s.vol + stufe) : Math.max(ziel, s.vol - stufe);
        s.warte = Math.max(0, s.warte - dt);
        try {
          if (s.vol > 0 && s.audio.paused && s.warte === 0 && (name === stueck)) {
            if (s.neu) { s.audio.currentTime = 0; s.neu = false; }
            if (!(JINGLES.includes(name) && s.audio.ended)) {
              const p = s.audio.play();
              s.warte = 1000; // bei Ablehnung erst nach einer Sekunde neu versuchen
              if (p && p.catch) p.catch(() => { /* Datei fehlt oder Browser lehnt ab: still */ });
            }
          }
          s.audio.volume = Math.max(0, Math.min(1, s.vol));
          if (s.vol === 0 && ziel === 0 && !s.audio.paused) s.audio.pause();
        } catch (fehler) { s.defekt = true; }
      }
    }
    const lauter = (d) => { zustand.lautstaerke = Math.max(0, Math.min(1, Math.round((zustand.lautstaerke + d) * 20) / 20)); merken(); return hinweis(); };
    const hinweis = () => (zustand.lautstaerke <= 0 ? "Musik aus" : "Musik: " + Math.round(zustand.lautstaerke * 100) + " % (, leiser · . lauter)");
    return { zustand, stuecke, schritt, entsperren() { zustand.entsperrt = true; }, lauter: () => lauter(0.05), leiser: () => lauter(-0.05), hinweis };
  }

  // Audio für ein Stück: neben dem Spiel, eingebettet, oder vom Spielserver nachgeladen (#114, Einzeldatei auf der Lernplattform). Klappt das nicht, gilt das Stück als defekt.
  function audioFuer(fenster, url) {
    const holen = typeof Nachladen !== "undefined" && Nachladen.noetig(fenster, url), innen = fenster.EINGEBETTET && fenster.EINGEBETTET[url];
    if (fenster.EINGEBETTET && !innen && !holen) throw new Error("Musik nicht eingebettet"); // still statt CSP-Fehler
    const x = new fenster.Audio();
    x.preload = "none";
    if (!holen) { x.src = innen || url; return x; }
    x.wartet = true; // der Abspieler startet erst, wenn die Datei da ist
    Nachladen.blob(fenster, url).then((b) => { x.src = b; x.wartet = false; }, () => { x.wartet = false; x.fehlt = true; });
    return x;
  }

  // Im Browser: Abspieler anlegen, auf die erste Eingabe und die Tasten , und . hören. Liefert { schritt(zustand) } oder null.
  // ton: der Ton-Abspieler (für stumm), darf fehlen.
  function starten(fenster, ton) {
    if (typeof fenster.Audio === "undefined") return null;
    let speicher = null;
    try { speicher = fenster.localStorage; } catch (fehler) { speicher = null; }
    const a = abspieler({ neuesAudio: (url) => audioFuer(fenster, url), speicher, stumm: () => !!(ton && ton.zustand && ton.zustand.stumm) });
    const dok = fenster.document;
    let kasten = null, zeit = null;
    function zeige(text) {
      if (!dok || !dok.body) return;
      if (!kasten) {
        kasten = dok.createElement("div");
        kasten.style.cssText = "position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:5;padding:8px 18px;border-radius:10px;" +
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
      if (e.code === "Comma") zeige(a.leiser());
      else if (e.code === "Period") zeige(a.lauter());
    });
    let letzte = null;
    return {
      abspieler: a,
      schritt(z, jetzt) { // jetzt: Millisekunden (requestAnimationFrame-Zeit)
        const dt = letzte === null ? 0 : Math.min(250, Math.max(0, jetzt - letzte));
        letzte = jetzt;
        a.schritt(stueckFuer(z), z.phase === "pause", dt);
      },
    };
  }

  return { SCHLUESSEL, STUECKE, BLENDE_MS, PAUSE_FAKTOR, stueckFuer, abspieler, audioFuer, starten };
})();

if (typeof module !== "undefined") {
  if (typeof Nachladen === "undefined") globalThis.Nachladen = require("./nachladen.js");
  module.exports = Musik;
}
