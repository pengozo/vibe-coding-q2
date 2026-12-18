// Meldekasten (#54, als Dialog hinter dem Knopf "Fehler/Wunsch melden"): Fehler und Wünsche melden, ohne dass die Meldung sofort wirkt – die Lehrkraft prüft sie zuerst.
// Zwei Wege, ein Kasten (Auswahl Fehler/Wunsch, Kurztitel, Beschreibung; Hinweis "Keine Namen eintragen"):
//  1) Im iframe (window.parent !== window, z. B. Einzeldatei auf der Informatik-Plattform): Nachricht an das Elternfenster. Protokoll:
//       Spiel -> Plattform: { typ: "meldung", art: "bug" | "idee", titel (höchstens 120 Zeichen), text (höchstens 2000 Zeichen),
//                             zusatz: { version, schule, stockwerk, figur, seed, phase } }   (window.parent.postMessage(..., "*"))
//       Plattform -> Spiel: { typ: "meldung-ok" }  oder  { typ: "meldung-fehler", grund }   (nur beachtet, wenn event.source === window.parent)
//     "Danke" bei ok; bei Fehler oder ohne Antwort nach 5 s (ANTWORT_MS) zeigt der Kasten den Text markiert zum Kopieren.
//  2) Außerhalb eines iframes (GitHub Pages zu Hause): vorausgefülltes GitHub-Formular (.github/ISSUE_TEMPLATE/fehler.yml, wunsch.yml,
//     Label needs-triage) in neuem Tab, dazu "Text kopieren" (auch Ausweg bei gesperrten Popups).
// Dazu die Liste "Hier fehlen noch Bilder und Töne" (Laufzeit-Erkennung; in der Einzeldatei ausgeblendet, dort fehlen Bilder bewusst).
// Reine Funktionen (zusatz, nachricht, text, link, fehlendes) sind per module.exports in Node testbar; starten() verdrahtet index.html.
const Meldung = (function () {
  const REPO = "https" + "://github.com/pengozo/vibe-coding-q2"; // getrennt, damit die Einzeldatei keine Adresse nach außen enthält (Plattform-Regeln)
  const BASIS = REPO + "/issues/new";
  const VORLAGEN = { fehler: { datei: "fehler.yml", vorsatz: "Fehler: " }, wunsch: { datei: "wunsch.yml", vorsatz: "Wunsch: " } };
  const MAX_URL = 6000; // darüber lehnen manche Server die Adresse ab
  const MAX_TITEL = 100;
  const MAX_NACHRICHT_TITEL = 120, MAX_NACHRICHT_TEXT = 2000, ANTWORT_MS = 5000;
  const MAX_ZEILEN = 12; // so viele fehlende Dateien einzeln zeigen, der Rest wird gezählt

  // Zusatzdaten aus dem Zustand (darf null sein) und der Umgebung; nie Namen oder andere persönliche Daten.
  function zusatz(zustand, umgebung) {
    const u = umgebung || {};
    const z = zustand || null;
    const sp = z && z.spieler && z.spieler[0];
    return {
      version: u.version || "unbekannt",
      schule: z && typeof z.schule === "number" ? z.schule + 1 : null,
      ebene: z && typeof z.ebene === "number" ? z.ebene : null,
      raum: z && z.stockwerk && typeof z.stockwerk.aktuell === "number" ? z.stockwerk.aktuell + 1 : null,
      figur: sp && typeof sp.figur === "number" ? sp.figur : null, // 0 = Standardfigur, 1 bis 5 = Figuren (#48)
      zufall: z && typeof z.zufall === "number" ? z.zufall : null, // Zufallsstand im Moment der Meldung (der Start-Seed steckt nicht im Zustand)
      phase: z ? z.phase || null : null,
      tick: z && typeof z.tick === "number" ? z.tick : null,
      browser: String(u.browser || "").slice(0, 100),
    };
  }

  function daten(d) {
    const zeilen = ["Version: " + d.version];
    if (d.schule !== null) zeilen.push("Schule: " + d.schule + ", Ebene " + d.ebene + ", Raum " + d.raum);
    if (d.figur !== null) zeilen.push("Figur: Nr. " + d.figur);
    if (d.phase !== null) zeilen.push("Phase: " + d.phase + ", Tick " + d.tick + ", Zufallsstand " + d.zufall);
    zeilen.push("Browser: " + d.browser);
    return zeilen.join("\n");
  }

  const art = (a) => (a === "wunsch" || a === "idee" ? "wunsch" : "fehler");

  function titel(a, t) {
    return VORLAGEN[art(a)].vorsatz + String(t || "").replace(/\s+/g, " ").trim().slice(0, MAX_TITEL);
  }

  // Nachricht an die Plattform (Weg 1). art: "bug" | "idee" (alles außer "idee" gilt als bug).
  function nachricht(a, t, beschreibung, d) {
    return {
      typ: "meldung",
      art: a === "idee" || a === "wunsch" ? "idee" : "bug",
      titel: String(t || "").replace(/\s+/g, " ").trim().slice(0, MAX_NACHRICHT_TITEL),
      text: String(beschreibung || "").trim().slice(0, MAX_NACHRICHT_TEXT),
      zusatz: { version: d.version, schule: d.schule, stockwerk: d.ebene === null ? null : "Ebene " + d.ebene + ", Raum " + d.raum, figur: d.figur, seed: d.zufall, phase: d.phase },
    };
  }

  // Fertiger Text für "Text kopieren" (und zum Weitergeben an die Lehrkraft).
  function text(a, t, beschreibung, d) {
    return titel(a, t) + "\n\n" + String(beschreibung || "").trim() + "\n\n--\nSpieldaten\n" + daten(d);
  }

  // Link zum vorausgefüllten Formular (Feld-ids beschreibung und spieldaten). Ist er zu lang, wird die Beschreibung gekürzt.
  function link(a, t, beschreibung, d) {
    const bau = (b) => BASIS + "?template=" + VORLAGEN[art(a)].datei + "&title=" + encodeURIComponent(titel(a, t)) +
      "&beschreibung=" + encodeURIComponent(b) + "&spieldaten=" + encodeURIComponent(daten(d));
    let b = String(beschreibung || "").trim();
    let url = bau(b);
    while (url.length > MAX_URL && b.length > 0) {
      b = b.slice(0, Math.max(0, b.length - Math.max(20, url.length - MAX_URL)));
      url = bau(b + " […]");
    }
    return url;
  }

  // Erwartete Bilder aus den Datensätzen des Kerns (damit die Liste mitwächst, auch für Dinge, die im Lauf noch nicht vorkamen).
  // Gelesen werden alle exportierten Datensätze (Objekte, deren Einträge ein Feld "bild" haben, z. B. GEGNERTYPEN, GEGENSTAENDE, AKTIVE,
  // SELTENE, SCHAETZE und künftige). Pfad: grafik/<bild>.png. In den Gegenstands-Datensätzen (ITEM_SAETZE) gilt ohne "bild"
  // die Konvention grafik/items/<id>.png. Ergebnis ohne Doppelte (nach Pfad): [{ name, pfad }], pfad relativ zu grafik/.
  const ITEM_SAETZE = ["GEGENSTAENDE", "AKTIVE", "SELTENE", "SCHAETZE"];
  // dingBilder (Bilder.DING_BILDER): Gegenstände, deren Bild anders heißt als die id (z. B. navi → items/navi-flieger.png).
  function erwartet(kern, dingBilder) {
    const aus = [], da = {};
    const neu = (name, pfad) => { if (!da[pfad]) { da[pfad] = true; aus.push({ name, pfad }); } };
    Object.keys(kern || {}).forEach((satz) => {
      const d = kern[satz];
      if (!d || typeof d !== "object" || Array.isArray(d)) return;
      Object.keys(d).forEach((id) => {
        const e = d[id];
        if (!e || typeof e !== "object") return;
        const name = typeof e.name === "string" ? e.name : id;
        const ding = ITEM_SAETZE.includes(satz) && dingBilder && dingBilder[id]; // so zeichnet Zeichnen den Gegenstand zuerst
        if (ding) neu(name, "items/" + ding + ".png");
        else if (typeof e.bild === "string" && e.bild) neu(name, e.bild + ".png");
        else if (ITEM_SAETZE.includes(satz)) neu(name, "items/" + id + ".png");
      });
    });
    return aus;
  }

  // Was fehlt? bilder: [{ name, pfad, quelle }] (quelle "eigen" | "ki" | "fehlt" | null = noch offen, wird ignoriert);
  // toene: [{ name, pfad, defekt }] (defekt true = Datei fehlt oder ist kaputt, sonst ok oder offen).
  // Ergebnis: bilder = ganz ohne Bild (nur Code-Form), kiAnzahl und ki = Zählung je Ordner der Bilder, die noch KI-Platzhalter sind, toene = fehlende Töne.
  function fehlendes(bilder, toene) {
    const ki = {};
    let kiAnzahl = 0;
    const fehlt = [];
    (bilder || []).forEach((b) => {
      if (b.quelle === "fehlt") fehlt.push({ name: b.name, pfad: "grafik/" + b.pfad });
      else if (b.quelle === "ki") { const o = b.pfad.split("/")[0]; ki[o] = (ki[o] || 0) + 1; kiAnzahl++; }
    });
    return { bilder: fehlt, ki, kiAnzahl, toene: (toene || []).filter((t) => t.defekt === true).map((t) => ({ name: t.name, pfad: t.pfad })) };
  }

  // Abschnitt "Mehr Abwechslung gewünscht" (#71): Varianten und Deko aus dem Datensatz Bilder.UMGEBUNG, die noch kein Bild haben.
  // eintraege: Bilder.umgebungEintraege(...) = [{ name, pfad (mit .png, relativ zu grafik/), w, h }]; da: pfad -> true (Bild vorhanden, eigen oder KI),
  // false (fehlt) oder fehlender Schlüssel (noch offen, zählt nicht). Ergebnis: [{ name, pfad: "grafik/<pfad>", groesse: "32×32" }].
  // da[pfad] === "ki" (#72): nur die KI-Ersatzkachel ist da; der Eintrag bleibt in der Liste, mit dem Vermerk "KI-Bild, gern selbst zeichnen".
  function abwechslung(eintraege, da) {
    return (eintraege || []).filter((e) => da && (da[e.pfad] === false || da[e.pfad] === "ki")).map((e) => ({ name: e.name, pfad: "grafik/" + e.pfad, groesse: e.w + "×" + e.h, ...(da[e.pfad] === "ki" ? { ki: true } : {}) }));
  }
  // Zeilen für die Anzeige: höchstens max (12) Einträge, dann "… und N weitere".
  function abwechslungZeilen(fehlend, max) {
    const m = max === undefined ? MAX_ZEILEN : max;
    const zeilen = fehlend.slice(0, m).map((f) => f.name + " → " + f.pfad + " (" + f.groesse + ")" + (f.ki ? " – KI-Bild, gern selbst zeichnen" : ""));
    if (fehlend.length > m) zeilen.push("… und " + (fehlend.length - m) + " weitere");
    return zeilen;
  }

  // Muss das Spiel beim Öffnen des Dialogs pausiert werden? Nur im laufenden Einzelspiel (phase "spiel", eine Figur): Dort schaltet Esc zwischen
  // "spiel" und "pause" um (Kern, pausenSchritt). In Titel, Pause, Koop und allen anderen Phasen bleibt alles, wie es ist.
  function pausierenNoetig(zustand) {
    return !!zustand && zustand.phase === "spiel" && !!zustand.spieler && zustand.spieler.length === 1;
  }

  function versionAusSkripten(dok) {
    const s = dok.querySelector && dok.querySelector('script[src*="spiel.js"]');
    const m = s && /[?&]v=([^&"]+)/.exec(s.getAttribute("src") || "");
    return m ? m[1] : "ohne Versionsangabe (Einzeldatei oder lokal)";
  }

  // Verdrahtet die Kästen aus index.html. holeZustand: () => aktueller Spielzustand.
  function starten(fenster, holeZustand) {
    const dok = fenster.document;
    const kasten = dok.getElementById("meldekasten");
    if (!kasten) return null;
    const f = (id) => dok.getElementById(id);
    const feldArt = f("meld-art"), feldTitel = f("meld-titel"), feldText = f("meld-text"), status = f("meld-status"), ausgabe = f("meld-ausgabe");
    const schleier = f("meld-schleier") || kasten, knopf = f("meld-knopf");
    if (fenster.innerWidth < 900) { const fk = f("fehlkasten"); if (fk) fk.open = false; } // schmal: eingeklappt

    // Dialog: der Knopf "Fehler/Wunsch melden" liegt immer über dem Spiel. Beim Öffnen pausiert das Spiel über die vorhandene Eingabe
    // (ein Esc-Tastendruck an das Fenster, wie ihn die Eingabe kennt); beim Schließen bleibt es pausiert (Esc oder Enter setzt fort).
    function oeffnen() {
      let z = null;
      try { z = holeZustand ? holeZustand() : null; } catch (e) { /* ohne Zustand */ }
      if (pausierenNoetig(z)) {
        try { fenster.dispatchEvent(new fenster.KeyboardEvent("keydown", { code: "Escape", key: "Escape" })); } catch (e) { /* dann läuft das Spiel weiter */ }
      }
      schleier.hidden = false;
      feldTitel.focus();
    }
    function schliessen() {
      schleier.hidden = true;
      const a = dok.activeElement;
      if (a && a.blur) a.blur(); // sonst bekäme ein fokussierter Knopf die Tasten statt des Spiels
    }
    if (knopf) {
      knopf.addEventListener("click", () => { if (schleier.hidden) oeffnen(); else schliessen(); });
      ["keydown", "keyup"].forEach((n) => knopf.addEventListener(n, (e) => { if (e.code === "Enter" || e.code === "Space" || e.code === "NumpadEnter") e.stopPropagation(); }));
    }
    f("meld-zu").addEventListener("click", schliessen);
    schleier.addEventListener("pointerdown", (e) => { if (e.target === schleier) schliessen(); }); // Klick neben den Kasten schließt
    // Tasten im Dialog gehören dem Dialog: weder Figur (WASD, Leertaste) noch Spiel-Kürzel (R, Tab, Esc) dürfen sie sehen; Esc schließt nur den Dialog.
    ["keydown", "keyup", "keypress"].forEach((n) => schleier.addEventListener(n, (e) => {
      e.stopPropagation();
      if (n === "keydown" && e.code === "Escape" && !e.repeat) schliessen();
    }));

    const imRahmen = fenster.parent && fenster.parent !== fenster;
    let wartet = null;
    if (imRahmen) {
      fenster.addEventListener("message", (e) => {
        const m = e.data;
        if (e.source !== fenster.parent || !m || typeof m !== "object") return;
        if (m.typ !== "meldung-ok" && m.typ !== "meldung-fehler") return;
        if (wartet) { fenster.clearTimeout(wartet); wartet = null; }
        if (m.typ === "meldung-ok") {
          status.textContent = "Danke, ist angekommen – die Lehrkraft schaut es sich an.";
          feldTitel.value = ""; feldText.value = ""; ausgabe.hidden = true;
        } else {
          status.textContent = "Das hat nicht geklappt" + (m.grund ? " (" + String(m.grund).slice(0, 100) + ")" : "") + ". Bitte „Text kopieren“ nehmen.";
          zeigen(text(feldArt.value, feldTitel.value, feldText.value, aktuell()));
        }
      });
    }

    function aktuell() {
      let z = null;
      try { z = holeZustand ? holeZustand() : null; } catch (e) { /* ohne Zusatzdaten */ }
      return zusatz(z, { version: versionAusSkripten(dok), browser: fenster.navigator && fenster.navigator.userAgent });
    }
    function pruefen() {
      if (!feldTitel.value.trim() && !feldText.value.trim()) { status.textContent = "Bitte Titel oder Beschreibung eingeben."; return false; }
      return true;
    }
    function zeigen(t) { ausgabe.hidden = false; ausgabe.value = t; ausgabe.focus(); ausgabe.select(); }

    f("meld-melden").addEventListener("click", () => {
      if (!pruefen()) return;
      const d = aktuell();
      if (imRahmen) {
        status.textContent = "Wird gesendet …";
        if (wartet) fenster.clearTimeout(wartet);
        wartet = fenster.setTimeout(() => {
          wartet = null;
          status.textContent = "Keine Antwort. Bitte „Text kopieren“ nehmen und der Lehrkraft schicken.";
          zeigen(text(feldArt.value, feldTitel.value, feldText.value, d));
        }, ANTWORT_MS);
        try { fenster.parent.postMessage(nachricht(feldArt.value, feldTitel.value, feldText.value, d), "*"); } catch (e) { /* die Frist zeigt den Text */ }
        return;
      }
      const url = link(feldArt.value, feldTitel.value, feldText.value, d);
      let w = null;
      try { w = fenster.open(url, "_blank"); } catch (e) { /* gesperrt */ }
      if (w) { try { w.opener = null; } catch (e) { /* egal */ } status.textContent = "Das Formular ist offen. Dort auf „Absenden“ klicken (GitHub-Konto nötig)."; }
      else {
        status.textContent = "Der Link wurde gesperrt. Bitte „Text kopieren“ nehmen und der Lehrkraft schicken.";
        zeigen(text(feldArt.value, feldTitel.value, feldText.value, d));
      }
    });
    f("meld-kopieren").addEventListener("click", () => {
      if (!pruefen()) return;
      const t = text(feldArt.value, feldTitel.value, feldText.value, aktuell());
      zeigen(t); // immer sichtbar und markiert: klappt auch, wenn die Zwischenablage gesperrt ist (Lernplattform)
      const fertig = () => { status.textContent = "Kopiert. Bitte der Lehrkraft schicken."; };
      const nein = () => {
        let ok = false;
        try { ok = dok.execCommand && dok.execCommand("copy"); } catch (e) { /* egal */ }
        status.textContent = ok ? "Kopiert. Bitte der Lehrkraft schicken." : "Text ist markiert: Strg+C drücken, dann der Lehrkraft schicken.";
      };
      try { fenster.navigator.clipboard.writeText(t).then(fertig, nein); } catch (e) { nein(); }
    });

    fehlListe(fenster);
    return { aktuell, oeffnen, schliessen };
  }

  // Kasten "Hier fehlen noch Bilder und Töne". In der Einzeldatei (window.EINGEBETTET) fehlen Bilder bewusst: dort ausgeblendet.
  function fehlListe(fenster) {
    const dok = fenster.document;
    const box = dok.getElementById("fehlkasten");
    if (!box) return;
    if (fenster.EINGEBETTET) { box.hidden = true; const leiste = dok.getElementById("seitenleiste"); if (leiste) leiste.hidden = true; return; } // Leiste leer: das Spiel bekommt die ganze Breite
    const innen = dok.getElementById("fehl-inhalt"), kiBox = dok.getElementById("fehl-ki");
    const toene = [];
    if (typeof fenster.Audio === "function") {
      const namen = [];
      if (typeof Ton !== "undefined") Ton.TOENE.forEach((n) => namen.push({ name: n, pfad: "ton/" + n + ".mp3" }));
      if (typeof Musik !== "undefined") Musik.STUECKE.forEach((n) => namen.push({ name: "Musik " + n, pfad: "ton/musik/" + n + ".mp3" }));
      namen.forEach((n) => {
        const t = { name: n.name, pfad: n.pfad, defekt: undefined };
        toene.push(t);
        try {
          const a = new fenster.Audio();
          a.preload = "metadata";
          a.addEventListener("error", () => { t.defekt = true; });
          a.addEventListener("loadedmetadata", () => { t.defekt = false; });
          a.src = n.pfad;
        } catch (e) { /* offen lassen */ }
      });
    }
    const el = (tag, t) => { const e = dok.createElement(tag); if (t !== undefined) e.textContent = t; return e; };
    // Dinge aus den Datensätzen des Kerns, die nicht in der Tabelle von Bilder stehen: Bild selbst suchen (eigen, dann KI-Platzhalter)
    const sonstige = [];
    if (typeof Kern !== "undefined" && typeof fenster.Image === "function") {
      const inTabelle = {};
      (typeof Bilder !== "undefined" && Bilder.uebersicht ? Bilder.uebersicht() : []).forEach((b) => { inTabelle[b.pfad] = true; });
      erwartet(Kern, typeof Bilder !== "undefined" ? Bilder.DING_BILDER : null).filter((e) => !inTabelle[e.pfad]).forEach((e) => {
        const eintrag = { name: e.name, pfad: e.pfad, quelle: null };
        sonstige.push(eintrag);
        const versuche = ["grafik/" + e.pfad, "grafik/ki-platzhalter/" + e.pfad];
        const probe = (k) => {
          if (k >= versuche.length) { eintrag.quelle = "fehlt"; return; }
          const b = new fenster.Image();
          b.onload = () => { eintrag.quelle = k === 0 ? "eigen" : "ki"; };
          b.onerror = () => probe(k + 1);
          b.src = versuche[k];
        };
        probe(0);
      });
    }
    function malen() {
      const bilder = (typeof Bilder !== "undefined" && Bilder.uebersicht ? Bilder.uebersicht() : []).concat(sonstige);
      const r = fehlendes(bilder, toene);
      innen.textContent = "";
      const eintraege = r.bilder.map((b) => ({ text: b.name + " → " + b.pfad, art: "Bild" })).concat(r.toene.map((t) => ({ text: t.name + " → " + t.pfad, art: "Ton" })));
      if (!eintraege.length) innen.appendChild(el("p", "Alles da – danke!"));
      else {
        const ul = el("ul");
        eintraege.slice(0, MAX_ZEILEN).forEach((e) => ul.appendChild(el("li", e.text)));
        if (eintraege.length > MAX_ZEILEN) ul.appendChild(el("li", "… und " + (eintraege.length - MAX_ZEILEN) + " weitere"));
        innen.appendChild(ul);
        innen.appendChild(el("p", "Bilder: PNG, durchsichtiger Hintergrund, 16×16 oder 32×32 Pixel. Töne: kurze mp3. Fehlt ein Gegenstand: grafik/items/<id>.png"));
      }
      [["Bilder hochladen", "grafik"], ["Töne hochladen", "ton"]].forEach((l) => {
        const a = el("a", l[0] + " (Anleitung)");
        a.href = REPO + "/blob/main/" + l[1] + "/LIESMICH.md";
        a.target = "_blank"; a.rel = "noopener";
        innen.appendChild(a); innen.appendChild(el("br"));
      });
      kiBox.textContent = "";
      kiBox.appendChild(el("summary", "Noch KI-Bilder (" + r.kiAnzahl + ", optional selbst zeichnen)"));
      kiBox.appendChild(el("p", "KI-Bilder sind vorerst erlaubt. Selbst gezeichnete ersetzen sie automatisch."));
      const ul = el("ul");
      Object.keys(r.ki).sort().forEach((o) => ul.appendChild(el("li", "grafik/" + o + "/: " + r.ki[o])));
      kiBox.appendChild(ul);
    }
    // Abschnitt "Mehr Abwechslung gewünscht" (#71): eingeklappt; die Bilder werden erst beim Aufklappen geprüft (einmal, je Pfad eine Anfrage).
    if (typeof Bilder !== "undefined" && Bilder.UMGEBUNG && typeof fenster.Image === "function") {
      const eintraege = Bilder.umgebungEintraege(Bilder.UMGEBUNG), da = {};
      const abschnitt = el("details");
      abschnitt.id = "fehl-umgebung";
      abschnitt.appendChild(el("summary", "Mehr Abwechslung gewünscht (" + eintraege.length + " Bilder)"));
      const abInnen = el("div");
      abschnitt.appendChild(abInnen);
      const zeigeAb = () => {
        abInnen.textContent = "";
        const offen = eintraege.filter((e) => da[e.pfad] === undefined).length;
        const zeilen = abwechslungZeilen(abwechslung(eintraege, da));
        abInnen.appendChild(el("p", "Räume sollen abwechslungsreicher aussehen: Bodenkacheln, Wände und Deko. Alles optional, nichts blockiert."));
        if (offen) abInnen.appendChild(el("p", "Wird geprüft …"));
        else if (!zeilen.length) abInnen.appendChild(el("p", "Alles da – danke!"));
        const ul = el("ul");
        zeilen.forEach((z) => ul.appendChild(el("li", z)));
        abInnen.appendChild(ul);
        abInnen.appendChild(el("p", "PNG, durchsichtiger Hintergrund. Wanddeko deckt die Wandkachel(n) oben: 32×32 oder 64×32. Randdeko steht auf dem Boden: 32×32."));
      };
      let geprueft = false;
      abschnitt.addEventListener("toggle", () => {
        if (!abschnitt.open || geprueft) return;
        geprueft = true;
        eintraege.forEach((e) => {
          const versuche = ["grafik/" + e.pfad, "grafik/ki-platzhalter/" + e.pfad];
          if (e.ersatz) versuche.push("grafik/ki-platzhalter/" + e.ersatz);
          const probe = (k) => {
            if (k >= versuche.length) { da[e.pfad] = false; zeigeAb(); return; }
            const b = new fenster.Image();
            b.onload = () => { da[e.pfad] = k === 2 ? "ki" : true; zeigeAb(); };
            b.onerror = () => probe(k + 1);
            b.src = versuche[k];
          };
          probe(0);
        });
      });
      zeigeAb();
      box.appendChild(abschnitt);
    }
    malen();
    [1500, 5000].forEach((ms) => fenster.setTimeout(malen, ms)); // Bilder und Töne melden sich nach und nach
  }

  return { zusatz, daten, nachricht, text, ANTWORT_MS, link, titel, fehlendes, erwartet, abwechslung, abwechslungZeilen, pausierenNoetig, versionAusSkripten, starten, MAX_URL };
})();

if (typeof module !== "undefined") module.exports = Meldung;
