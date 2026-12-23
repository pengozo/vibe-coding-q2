(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  $("home").inert = false;
  // Einzeldatei für die Lernplattform (#84, build/schulschluss-online.html): Bilder und Töne stehen in window.EINGEBETTET,
  // die Lobby-Adresse ist absolut (window.LOBBY_ADRESSE). Im Ordner-Build (online/dist/) ist sie relativ wie bisher.
  const EINZELDATEI = !!window.EINGEBETTET;
  const LOBBY = window.LOBBY_ADRESSE || "api/lobby";
  // Bild unter grafik/: in der Einzeldatei die data:-Adresse (eigenes Bild vor KI-Platzhalter), sonst der Pfad.
  const bild = (pfad) => {
    if (!EINZELDATEI) return "grafik/" + pfad;
    const e = window.EINGEBETTET, eigen = e["grafik/" + pfad];
    return eigen && eigen !== "data:," ? eigen : e["grafik/ki-platzhalter/" + pfad] || "data:,";
  };
  // Speicher-Rückfall (#84): Im Sandbox-iframe der Plattform gibt es kein localStorage (Speicher.laden liefert dann [],
  // speichern false). Was in dieser Sitzung erspielt wird, gilt trotzdem, bis die Seite neu lädt.
  const sitzung = [];
  const frei = {
    laden: () => Speicher.laden().concat(sitzung).filter((t, k, a) => a.indexOf(t) === k),
    speichern(liste) {
      for (const t of liste) if (!sitzung.includes(t)) sitzung.push(t);
      return Speicher.speichern(liste);
    },
  };
  // Adresszeile und Neuladen (#84): Im Sandbox-iframe (opaker Ursprung) kann replaceState scheitern, in der Offline-Datei
  // der Plattform (srcdoc) gibt es keinen Pfad zum Neuladen.
  const adresseOhneParameter = () => {
    try {
      history.replaceState(null, "", location.pathname);
    } catch {}
  };
  const neuLaden = (parameter = "") => (location.protocol === "about:" ? location.reload() : location.replace(location.pathname + parameter));
  // Figuren (#48): Namen, Anzahl und Werte kommen aus Kern.CHARAKTERE. Die Lobby überträgt nur die Nummer der Figur (1 bis 7).
  const names = Kern.CHARAKTERE.map((c) => c.name);
  // Fehlt das Bild einer Figur (z. B. der Nerd, #78, bis es gezeichnet ist), zeigt das Bild ein Ersatzporträt aus Formen statt einer leeren Stelle.
  function ersatzPortrait(img) {
    if (img.dataset.ersatz) return img; // nur einmal anmelden (die Lobby setzt das Bild öfter)
    img.dataset.ersatz = "1";
    img.addEventListener("error", () => {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      const g = c.getContext("2d");
      g.fillStyle = "#3f7a4a"; g.fillRect(14, 40, 36, 22); // Pullunder
      g.fillStyle = "#f1c9a5"; g.beginPath(); g.arc(32, 26, 15, 0, Math.PI * 2); g.fill(); // Kopf
      g.strokeStyle = "#14161c"; g.lineWidth = 3; g.beginPath(); // Brille
      g.arc(25, 26, 6, 0, Math.PI * 2); g.moveTo(45, 26); g.arc(39, 26, 6, 0, Math.PI * 2); g.moveTo(31, 26); g.lineTo(33, 26); g.stroke();
      img.src = c.toDataURL();
    });
    return img;
  }
  const heroes = Kern.CHARAKTERE.map((c, i) => {
    const btn = document.createElement("button");
    btn.className = "hero";
    btn.dataset.skin = String(i + 1);
    btn.title = c.rolle + ": " + c.staerke + ". " + c.schwaeche + ".";
    btn.setAttribute("aria-pressed", String(i === 0));
    const portrait = document.createElement("span");
    portrait.className = "portrait";
    const img = ersatzPortrait(document.createElement("img"));
    img.src = bild("figuren/spieler-" + (i + 1) + ".png");
    img.alt = "";
    const check = document.createElement("span");
    check.className = "check";
    check.textContent = "✓";
    portrait.append(img, check);
    const label = document.createElement("span");
    label.textContent = c.name;
    btn.append(portrait, label);
    $("roster").append(btn);
    // Gesperrte Figur (#78, Nerd): nicht wählbar, bis ihre Freischaltung in diesem Browser erspielt ist
    if (c.freischaltung && !Kern.figurFrei(i + 1, frei.laden())) {
      btn.disabled = true;
      btn.title = "Gesperrt: " + Kern.bedingungText(c.freischaltung);
      label.textContent = c.name + " \u{1F512}";
    }
    return btn;
  });
  // Spielversion (#19): Build-Kennung aus dem Quelltext von Kern, Gleichschritt und Synchron. Alle Rechner müssen sie teilen,
  // sonst rechnen sie verschieden (Gleichlauf). Nur in diesem Programm gerechnet, nichts davon hängt vom Browser ab.
  function buildKennung() {
    let h = 2166136261;
    const mische = (t) => {
      for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
    };
    for (const [name, teil] of [["Kern", Kern], ["Gleichschritt", Gleichschritt], ["Synchron", Synchron]])
      for (const k of Object.keys(teil).sort()) mische(name + "." + k + "=" + (typeof teil[k] === "function" ? teil[k].toString() : JSON.stringify(teil[k])));
    return ("00000000" + (h >>> 0).toString(16)).slice(-8).toUpperCase();
  }
  const BUILD = buildKennung();
  const meineFrei = () => Kern.vereinigt(frei.laden(), []).slice(0, 40);
  const fremdeFrei = (t) => (typeof t === "string" && t ? t.split(",") : []);
  // Vier Plätze (#98): r.spieler ist die Liste aus der Lobby [{ figur, ver, frei, weg, schluss }], r.role die eigene Stelle darin, Platz 0 der Host.
  const PLAETZE = Kern.KOOP.maxFiguren;
  const ANZAHL = ["", "allein", "zu zweit", "zu dritt", "zu viert"];
  const versionPasst = (r) => r.spieler.every((s) => s.ver === r.spieler[0].ver);
  // Easy Mode (#83): gemerkt wie im Offline-Spiel; im Koop zählt die Wahl des Hosts (geht über die Lobby an die Gäste, Spalte easy).
  let easy = Speicher.ladenModus() === "easy";
  function easyAnzeigen() {
    $("easy").setAttribute("aria-pressed", String(easy));
    $("easy").textContent = "Easy Mode: " + (easy ? "an" : "aus");
  }
  easyAnzeigen();
  $("easy").onclick = () => {
    easy = !easy;
    Speicher.speichernModus(easy ? "easy" : "normal");
    easyAnzeigen();
    if (ton) ton.spiele("rassel");
  };
  let skin = 1,
    room = null,
    playing = false,
    requesting = false;
  // Töne (#49) und Musik (#50) wie im Offline-Spiel: js/ton.js und js/musik.js; M schaltet stumm, , und . regeln die Musik.
  const ton = typeof Ton === "undefined" ? null : Ton.starten(window);
  const musik = typeof Musik === "undefined" ? null : Musik.starten(window, ton);
  const MENUE_TON = { 500: "muenze", 620: "aufstieg", 720: "gegenstand", 830: "aufstieg", 880: "tuer" };
  function tone(freq = 500) {
    if (ton) ton.spiele(MENUE_TON[freq] || "muenze");
  }
  function soundAnzeigen() {
    const an = !!ton && !ton.zustand.stumm;
    const label = an ? "Ton ausschalten" : "Ton einschalten";
    $("sound").title = label;
    $("sound").setAttribute("aria-label", label);
    $("waves").setAttribute("d", an ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "M16 9l6 6m0-6-6 6");
  }
  soundAnzeigen();
  $("sound").onclick = () => {
    if (ton) ton.stummUmschalten();
    soundAnzeigen();
    tone();
  };
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyM") setTimeout(soundAnzeigen, 0);
  });
  // Vollbild (#79): Knopf in der Spielleiste und Taste V wie im Offline-Spiel; schaerfe passt die Zeichenschärfe an die angezeigte Größe an (nur Anzeige).
  let schaerfe = null;
  if (typeof Vollbild !== "undefined") {
    Vollbild.starten(window, () => requestAnimationFrame(() => schaerfe && schaerfe()));
    window.addEventListener("resize", () => schaerfe && schaerfe());
    const vk = $("vollbild-knopf");
    if (vk) vk.addEventListener("click", () => $("leinwand").focus()); // Tab (Werte) braucht den Fokus auf der Leinwand
  }
  $("help").onclick = () => $("manual").showModal();
  $("closeHelp").onclick = () => $("manual").close();
  heroes.forEach((btn, i) => {
    btn.onclick = () => {
      skin = i + 1;
      heroes.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      tone();
    };
  });
  function msg(text) {
    $("error").textContent = text;
  }
  function joinMode(on) {
    $("actions").hidden = $("solo").hidden = $("laufWahl").hidden = on;
    $("joinForm").hidden = !on;
    msg("");
    if (on && !$("code").value) $("code").focus();
  }
  const inviteCode = new URLSearchParams(location.search).get("lobby") || "";
  if (/^[A-Z2-9]{6}$/i.test(inviteCode)) {
    $("code").value = inviteCode.toUpperCase();
    joinMode(true);
  }
  $("code").oninput = () => {
    $("code").value = $("code")
      .value.toUpperCase()
      .replace(/[^A-Z2-9]/g, "");
    msg("");
  };
  $("joinOpen").onclick = () => joinMode(true);
  $("cancel").onclick = () => {
    joinMode(false);
    adresseOhneParameter();
  };
  $("create").onclick = () => enter(false);
  // Beitreten über Knopf und Eingabetaste, nicht über das Absenden des Formulars: Im Sandbox-iframe der Plattform (ohne
  // allow-forms) schickt der Browser kein submit-Ereignis (#84).
  const beitreten = (e) => {
    e.preventDefault();
    enter(true);
  };
  $("join").onclick = beitreten;
  $("code").onkeydown = (e) => {
    if (e.key === "Enter") beitreten(e);
  };
  $("joinForm").onsubmit = (e) => e.preventDefault();
  $("solo").onclick = () => begin(null);
  // Debug-Modus (#94) im Menü: das Wort „debug“ tippen (nicht im Code-Feld) oder #debug in der Adresse öffnet das Titelbild mit der Levelauswahl, nur allein
  let wort = "";
  const debugOeffnen = () => { if (!playing && !requesting && !room) begin(null, undefined, true); };
  window.addEventListener("keydown", (e) => {
    if (playing || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLInputElement || Einstellungen.offen) return;
    wort = (wort + (e.key || "").toLowerCase()).slice(-5);
    if (wort === "debug") { wort = ""; debugOeffnen(); }
  });
  $("laufWahl").onclick = () => Lauf.oeffnen((lauf) => { // #103: Tageslauf oder eigener Seed, nur allein (im Koop kommt der Seed aus der Lobby)
    if (!requesting && !room) begin(null, lauf);
  });
  $("einstellungen").onclick = $("einstellungenSpiel").onclick = () => Einstellungen.oeffnen();
  $("leave").onclick = () => leave();
  $("exit").onclick = () => leave();
  $("start").onclick = () => {
    if (room && !room.role && room.spieler.length > 1) {
      room.startWanted = true;
      $("start").disabled = true;
      poll(room);
    }
  };
  async function copy(s) {
    try {
      await navigator.clipboard.writeText(s);
      msg(s.includes("://") ? "Einladungslink kopiert." : "Code kopiert.");
      tone(720);
    } catch {
      window.prompt("Zum Kopieren markieren", s);
    }
  }
  $("invite").onclick = () => copy(location.origin + location.pathname + "?lobby=" + room.code);
  if (EINZELDATEI) $("invite").remove(); // Einladungslink im iframe der Plattform sinnlos: dort nur den Code weitergeben
  $("copyCode").onclick = () => copy(room.code);
  async function api(action, data) {
    const r = await fetch(LOBBY, {
      method: "POST",
      headers: { "content-type": "application/json" }, // ohne cache: "no-store": Firefox fragt sonst im iframe der Plattform vor jeder Anfrage neu nach (CORS), die Antworten sind ohnehin no-store
      body: JSON.stringify({ action, ...data }),
      signal: AbortSignal.timeout(7000),
    });
    const payload = await r.json();
    if (!r.ok) {
      const err = new Error(payload.message || "Die Lobby ist nicht erreichbar.");
      err.code = r.status;
      err.weg = !!payload.weg; // die anderen spielen ohne mich weiter (#98)
      throw err;
    }
    return payload;
  }
  function credentials(r) {
    return { code: r.code, token: r.token };
  }
  function disconnect() {
    if (!room) return;
    const old = room;
    room = null;
    clearTimeout(old.timer);
    old.links?.forEach((l) => l?.close());
    // Abmelden als sendBeacon (text/plain): kommt auch beim Schließen der Seite noch an. JSON bräuchte im iframe der Plattform erst eine Vorabfrage (#98).
    try {
      navigator.sendBeacon(LOBBY, JSON.stringify({ action: "leave", ...credentials(old) }));
    } catch {}
  }
  function leave(reason = "") {
    disconnect();
    if (playing) {
      neuLaden(reason ? "?ende=1" : "");
      return;
    }
    $("waiting").hidden = true;
    $("select").hidden = false;
    joinMode(false);
    msg(reason);
    adresseOhneParameter();
  }
  if (new URLSearchParams(location.search).has("ende")) {
    msg("Verbindung beendet. Erstelle eine neue Lobby oder tritt erneut bei.");
    adresseOhneParameter();
  }
  window.addEventListener("pagehide", () => disconnect());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) neuLaden();
  });
  async function enter(join) {
    if (requesting || room || playing) return;
    const code = $("code").value.trim().toUpperCase();
    if (join && code.length !== 6) return msg("Bitte gib einen sechsstelligen Code ein.");
    requesting = true;
    msg(join ? "Lobby wird gesucht …" : "Lobby wird erstellt …");
    for (const b of document.querySelectorAll("#select button")) b.disabled = true;
    try {
      const data = await api(join ? "join" : "create", { skin, code, plaetze: PLAETZE, ver: BUILD, frei: meineFrei(), ...(join ? {} : { easy }) }); // #83: nur der Host bestimmt den Modus
      if (!Array.isArray(data.spieler)) throw Object.assign(new Error("Die Lobby auf dem Server ist noch nicht auf dem neuen Stand. Bitte später noch einmal versuchen."), { code: 409 });
      room = { ...data, lastOk: performance.now() };
      msg("");
      $("waiting").hidden = false;
      $("select").hidden = true;
      tone(620);
      renderRoom();
      poll(room);
    } catch (e) {
      msg(e.code ? e.message : "Verbindung fehlgeschlagen. Bitte versuche es erneut.");
    } finally {
      requesting = false;
      for (const b of document.querySelectorAll("#select button")) b.disabled = false;
    }
  }
  // Warteraum: vier Plätze, besetzte mit Figur und Name, freie als blasser Geist.
  const sitze = Array.from({ length: PLAETZE }, (_, k) => {
    const platz = document.createElement("div"), img = document.createElement("img"), name = document.createElement("b"), rolle = document.createElement("small");
    img.alt = "";
    platz.append(img, name, rolle);
    platz.style.setProperty("--farbe", Zeichnen.FIGUR_FARBEN[k]); // dieselbe Farbe wie im Spiel
    $("sitze").append(platz);
    return { platz, img, name, rolle };
  });
  function renderRoom() {
    const r = room, n = r.spieler.length;
    $("copyCode").textContent = r.code;
    sitze.forEach((s, k) => {
      const p = r.spieler[k];
      (p ? ersatzPortrait(s.img) : s.img).src = bild(p ? "figuren/spieler-" + p.figur + ".png" : "figuren/geist.png");
      s.platz.className = p ? "besetzt" : "frei";
      s.name.textContent = p ? names[p.figur - 1] : "Frei";
      s.rolle.textContent = !p ? "" : p.ver !== r.spieler[0].ver ? "andere Version" : k === r.role ? "Du" : k === 0 ? "Host" : "Spieler " + (k + 1);
      s.rolle.classList.toggle("falsch", !!p && p.ver !== r.spieler[0].ver);
    });
    const passt = versionPasst(r);
    $("message").textContent = !passt
      ? "Die Spielversionen sind verschieden. Ihr alle: Seite neu laden (Strg+F5), dann neu verbinden."
      : r.role
        ? "Ihr seid " + ANZAHL[n] + ". Der Host startet das Spiel."
        : n === PLAETZE
          ? "Ihr seid zu viert. Bereit?"
          : n > 1
            ? "Ihr seid " + ANZAHL[n] + ". Starte – oder warte auf weitere."
            : EINZELDATEI
              ? "Gib den Code an bis zu drei Personen weiter."
              : "Teile den Link oder den Code mit bis zu drei Personen.";
    $("start").hidden = !!r.role;
    if (!EINZELDATEI) $("invite").hidden = !!r.role;
    $("easyHinweis").hidden = !r.easy; // #83: alle sehen, dass der Run im Easy Mode läuft
    $("start").disabled = n < 2 || !!r.startWanted || !passt;
  }
  // Jeder mit jedem (docs/adr/0001-koop-jeder-mit-jedem.md): Die Lobby vermittelt je Mitspieler eine WebRTC-Verbindung ohne externe STUN- oder TURN-Dienste.
  // Wenn zu einem Mitspieler keine direkte Route verfügbar ist, überträgt die Lobby für dieses Paar weiter die Eingaben.
  // k: Platz des Mitspielers. Der niedrigere Platz bietet an, der höhere antwortet.
  function quickLink(r, k) {
    const antwortet = r.role > k;
    let pc,
      channel,
      signal = null,
      accepted = false,
      stopped = false,
      seen = 0,
      sent = -1;
    const born = performance.now();
    function close() {
      stopped = true;
      signal = null;
      seen = 0;
      try {
        channel?.close();
        pc?.close();
      } catch {}
    }
    const active = () =>
      !stopped && channel?.readyState === "open" && seen > 0 && performance.now() - seen < 320;
    function attach(ch) {
      if (stopped || channel || ch.label !== "q2-input") {
        ch.close();
        return;
      }
      channel = ch;
      ch.onclose = () => {
        seen = 0;
        if (room === r) poll(r);
      };
      ch.onmessage = (e) => {
        if (room !== r || stopped || typeof e.data !== "string" || e.data.length > 7000) return;
        try {
          if (!sim.receive(k, JSON.parse(e.data))) return; // unverständlich: ignorieren (Prüfung in Synchron.receive)
          seen = performance.now();
          signal = null;
        } catch {
          close();
        }
      };
    }
    async function publish(description) {
      if (stopped) return;
      await pc.setLocalDescription(description);
      if (pc.iceGatheringState !== "complete") {
        await new Promise((resolve) => {
          const end = () => {
            pc.removeEventListener("icegatheringstatechange", check);
            resolve();
          };
          const check = () => {
            if (pc.iceGatheringState === "complete") end();
          };
          pc.addEventListener("icegatheringstatechange", check);
          setTimeout(end, 1600);
          check();
        });
      }
      if (!stopped && pc.localDescription?.sdp.length <= 6000) signal = pc.localDescription.sdp;
    }
    try {
      pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: "max-bundle" });
      if (antwortet) pc.ondatachannel = (e) => attach(e.channel);
      else {
        attach(pc.createDataChannel("q2-input", { ordered: false, maxRetransmits: 0 }));
        pc.createOffer().then(publish).catch(close);
      }
    } catch {
      close();
    }
    return {
      close,
      active,
      get signal() {
        if (!stopped && performance.now() - born > 13000 && !seen) close();
        return performance.now() - born < 4500 ? signal || undefined : undefined;
      },
      async accept(sdp) {
        if (!sdp && accepted && antwortet) signal = null;
        if (!sdp || accepted || stopped || typeof sdp !== "string" || sdp.length > 6000) return;
        accepted = true;
        try {
          if (!sdp.includes("m=application") || /m=(audio|video)/.test(sdp)) return close();
          await pc.setRemoteDescription({ type: antwortet ? "offer" : "answer", sdp });
          if (antwortet) await publish(await pc.createAnswer());
          else signal = null;
        } catch {
          close();
        }
      },
      send() {
        if (stopped || channel?.readyState !== "open" || channel.bufferedAmount > 16384) return;
        const n = sim.frame;
        if (sent === n && performance.now() - (this.sentTime || 0) < 100) return;
        try {
          channel.send(JSON.stringify(sim.packet(k)));
          this.sentTime = performance.now();
          sent = n;
        } catch {
          close();
        }
      },
    };
  }
  const mitspieler = (r) => r.links.filter((l, k) => l && !r.spieler[k].weg); // Verbindungen zu denen, die noch da sind
  const alleDirekt = (r) => mitspieler(r).every((l) => l.active());
  const stockt = (r, ms = 300) => performance.now() - r.lief > ms; // so lange lief kein Schritt mehr
  const liste = (plaetze) => plaetze.map((k) => "Spieler " + (k + 1)).join(" und ");
  function status(r) {
    const da = mitspieler(r), direkt = da.filter((l) => l.active()).length;
    const txt =
      sim.gap <= -47 ? "Warte auf " + liste(sim.wartetAuf) + " …"
        : da.length === 0 ? "Du spielst allein weiter"
        : (direkt === da.length ? "Direkt" : direkt > 0 ? "Direkt " + direkt + " von " + da.length : "Koop") + " · " + r.code;
    if ($("status").textContent !== txt) $("status").textContent = txt;
  }
  let sim = null;
  // Ein Paket für alle: eine Anfrage je Runde, egal wie viele mitspielen. Verbindungsangebote sind lang; passen sie nicht alle hinein, wechseln sie sich ab.
  function paketFuerAlle(r) {
    const signale = r.links.map(() => null);
    let platz = 11000;
    r.runde = (r.runde || 0) + 1;
    for (let i = 0; i < signale.length; i++) {
      const k = (i + r.runde) % signale.length, s = r.links[k]?.signal;
      if (!s || s.length > platz) continue;
      signale[k] = s;
      platz -= s.length;
    }
    return { ...sim.packet(), signale: signale.some(Boolean) ? signale : undefined };
  }
  const KLAGE_MS = 8000; // so lange auf jemanden gewartet: der Lobby melden, dass er hängt
  const AUFGEBEN_MS = 30000; // so lange steht das Spiel: Run beenden (vorher nimmt die Lobby die hängende Person heraus)
  async function poll(r) {
    if (r.busy || r !== room || r.ohneLobby) return;
    clearTimeout(r.timer);
    r.busy = true;
    const started = performance.now();
    try {
      const anfrage = credentials(r);
      if (sim) {
        anfrage.packet = paketFuerAlle(r);
        anfrage.haben = sim.haben;
        if (stockt(r, KLAGE_MS) && !document.hidden) anfrage.klage = sim.wartetAuf.reduce((m, k) => m | (1 << k), 0);
      }
      const result = await api(r.startWanted && !playing ? "start" : "sync", anfrage);
      if (r !== room) return;
      r.lastOk = performance.now();
      if (r.retry) {
        msg("");
        r.retry = false;
      }
      if (!playing) {
        const vorher = r.spieler.length, alt = JSON.stringify([r.role, r.spieler]);
        r.spieler = result.spieler;
        r.role = result.role; // rückt auf, wenn vor mir jemand geht
        if (r.spieler.length < 2) r.startWanted = false;
        if (JSON.stringify([r.role, r.spieler]) !== alt) renderRoom();
        if (r.spieler.length > vorher) tone(830);
        if (result.started) {
          if (!versionPasst(r)) return leave("Die Spielversionen sind verschieden. Alle Seiten neu laden (Strg+F5).");
          begin(r);
        }
      }
      if (sim) {
        result.spieler.forEach((s, k) => {
          if (k === r.role || !s.weg) return;
          if (!r.spieler[k].weg) tone(500);
          r.spieler[k].weg = 1;
          r.links[k]?.close();
          sim.einfrieren(k); // ab jetzt meldet sim.haben, wie viele Schritte ich habe
          if (s.schluss !== null) sim.ausstieg(k, s.schluss);
        });
        (result.pakete || []).forEach((p, k) => {
          if (!p || k === r.role) return;
          const paket = JSON.parse(p);
          r.links[k]?.accept(paket.signale?.[r.role]);
          sim.receive(k, paket);
        });
        status(r);
      }
    } catch (e) {
      if (r !== room) return;
      if ($("abbruch").open) return disconnect(); // die Meldung zum Abbruch bleibt stehen, auch wenn die anderen schon gegangen sind
      if (!playing && r.startWanted && e.code === 409) { // inzwischen ist jemand gegangen, oder die Versionen passen nicht
        r.startWanted = false;
        renderRoom();
        return msg(e.message);
      }
      const weg = e.code === 410 || e.code === 403;
      if (playing && !e.fatal && !e.weg && alleDirekt(r) && (weg || performance.now() - r.lastOk > 30000)) {
        r.ohneLobby = weg; // die Lobby kennt das Spiel nicht mehr (z. B. neu gestartet), aber alle Verbindungen stehen: weiterspielen
        return;
      }
      if (weg || e.fatal || performance.now() - r.lastOk > 30000) {
        if (!playing) return leave(e.message);
        abbruch(e.weg ? "Du bist nicht mehr dabei" : "Verbindung verloren", e.message);
        return disconnect();
      }
      if (playing && !alleDirekt(r)) {
        r.retry = true;
        $("status").textContent = "Verbindung wird wiederhergestellt …";
      }
      if (!playing) {
        msg("Verbindung wird wiederhergestellt …");
        r.retry = true;
      }
    } finally {
      r.busy = false;
      if (r === room) {
        const delay = playing
          ? alleDirekt(r) && !stockt(r) && !sim.haben
            ? 2100
            : Math.max(8, 78 - (performance.now() - started))
          : r.startWanted
            ? 20
            : r.spieler.length > 1
              ? 225
              : 700;
        r.next = performance.now() + delay;
        r.timer = setTimeout(() => poll(r), delay);
      }
    }
  }

  // Start: alle Rechner rufen den Kern mit demselben Seed und denselben Figuren-Nummern auf (Startwerte aus Kern.CHARAKTERE,
  // Startplätze aus dem Kern). Die Hülle verändert den Zustand nicht.
  let freigeschaltetKoop = [];
  function spawn(seed, figur, modus, lauf) {
    return Kern.neuesSpiel(seed, {
      lauf, // #103: nur allein, im Koop undefined
      phase: "spiel",
      modus, // #83: allein die eigene Wahl, im Koop die des Hosts (aus der Lobby, auf allen Rechnern gleich)
      figur,
      spielerAnzahl: figur.length,
      freigeschaltet: figur.length === 1 ? frei.laden() : freigeschaltetKoop,
    });
  }
  // Ende des Runs mit klarer Meldung statt Einfrieren (#21): Prüfsummen weichen ab oder niemand ist mehr zu erreichen.
  function abbruch(titel, text) {
    if ($("abbruch").open) return;
    $("abbruchTitel").textContent = titel;
    $("abbruchText").textContent = text;
    $("neueLobby").onclick = () => leave();
    $("abbruch").addEventListener("cancel", (e) => e.preventDefault());
    $("abbruch").showModal();
  }
  function begin(r, lauf, mitDebug) {
    if (playing) return;
    playing = true;
    tone(880);
    $("home").hidden = true;
    $("game").hidden = false;
    const canvas = $("leinwand"),
      ctx = canvas.getContext("2d", { alpha: false }),
      role = r?.role || 0,
      skins = r ? r.spieler.map((s) => s.figur) : [skin];
    $("you").textContent = (r ? "P" + (role + 1) + " · " : "Solo · ") + names[skins[role] - 1];
    $("pause").hidden = !!r;
    $("status").textContent = r ? "Koop · " + r.code : "Esc · Pause";
    // Im Koop zählen die Freischaltungen aller Spieler (Host zuerst, dann die Gäste der Reihe nach): auf allen Rechnern dieselbe Liste aus denselben Angaben der Lobby.
    if (r) freigeschaltetKoop = r.spieler.reduce((l, s) => Kern.vereinigt(l, fremdeFrei(s.frei)), []);
    let z = spawn(r ? r.seed : Date.now() & 0x7fffffff, skins, (r ? r.easy === 1 : easy) ? "easy" : "normal", r ? undefined : lauf || Lauf.zufall(Date.now()));
    // Debug-Modus (#94) nur allein: im Koop rechnen alle denselben Run. mitDebug: gleich mit der Levelauswahl beginnen (Titelbild auf der Leinwand)
    const debug = r ? null : Debug.starten(window, canvas, { seed: () => Date.now() & 0x7fffffff, eigene: () => frei.laden() });
    if (debug) debug.an = !!mitDebug;
    if (mitDebug) z = Kern.neuesSpiel(Date.now() & 0x7fffffff, { figur: skins, aussehen: skins, freigeschaltet: frei.laden(), modus: easy ? "easy" : "normal" });
    let dpr = Zeichnen.anpassen(canvas, z.raum);
    canvas.style.setProperty("--ratio", String(canvas.width / canvas.height));
    if (typeof Vollbild !== "undefined") {
      schaerfe = () => {
        const f = Vollbild.faktor(canvas.getBoundingClientRect().width, Zeichnen.groesse(z.raum).breite);
        if (Math.abs((window.devicePixelRatio || 1) * f - dpr) > 1e-9) dpr = Zeichnen.anpassen(canvas, z.raum, f);
      };
      schaerfe();
    }
    canvas.focus();
    const input = Eingabe.starten(window, canvas, role);
    let werte = false;
    const zeiger = [];
    $("werte").onclick = () => {
      werte = !werte;
      canvas.focus();
    };
    window.addEventListener("keydown", (e) => {
      if (e.code === "Tab" && document.activeElement === canvas) {
        e.preventDefault();
        werte = true;
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "Tab") werte = false;
    });
    window.addEventListener("blur", () => {
      werte = false;
    });
    function read(state) {
      const e = input(state)[0];
      zeiger[role] = e.zeiger;
      return e;
    }
    if (r) {
      sim = Synchron.neu(z, role, Kern, Gleichschritt);
      r.lief = performance.now();
      r.links = r.spieler.map((_, k) => (k === role ? null : quickLink(r, k)));
    }
    // Nur die Anzeige glätten. Treffer und Nachberechnung verwenden die exakten Positionen.
    let shown = null,
      shownAt = 0;
    function view(state, now) {
      const dt = Math.min(3, Math.max(0.5, (now - shownAt) * 0.06));
      shownAt = now;
      if (
        !shown ||
        shown.stockwerk.aktuell !== state.stockwerk.aktuell ||
        shown.ebene !== state.ebene ||
        shown.dunkel?.versuch !== state.dunkel?.versuch || // Dark Mode (#113): neue Schule, alle springen an ihren Start
        shown.dunkel?.ende !== state.dunkel?.ende ||
        shown.bossRush?.nr !== state.bossRush?.nr || // Boss Rush (#96): neuer Raum, die Figuren springen an ihren Start
        state.tick < shown.tick ||
        state.phase !== "spiel" ||
        shown.phase !== state.phase
      )
        return (shown = state);
      const spieler = state.spieler.map((s, i) => {
        const a = shown.spieler[i],
          dx = s.x - a.x,
          dy = s.y - a.y,
          d = Math.hypot(dx, dy);
        if (d < 0.005 || d > 3.5 || a.herzen <= 0 !== s.herzen <= 0) return s;
        const fraction = Math.min(
          1,
          (1.55 * s.tempo * dt) / d,
          i === role || r.links[i].active() ? 1 : 1 - Math.exp(-dt * 0.58),
        );
        return fraction === 1 ? s : { ...s, x: a.x + dx * fraction, y: a.y + dy * fraction };
      });
      return (shown = { ...state, spieler });
    }
    const halt = Wucht.neuePause(); // Trefferwucht (#102)
    let last = 0,
      acc = 0,
      own = frei.laden(),
      prevNew = 0,
      gehoert = z,
      gezaehlt = z,
      bestzeit = null, // Boss Rush (#96)
      beendet = false;
    function animate(now) {
      if (!playing || (r && room !== r)) return;
      if (r && last && now - last > 1000) r.lief = now; // das eigene Fenster war im Hintergrund: das zählt nicht als Stillstand der anderen
      acc += last ? Math.min(100, now - last) : 0;
      last = now;
      if (!sim && Einstellungen.offen) acc = 0; // allein steht das Spiel, solange ein Fenster offen ist
      let n = 0;
      while (acc >= 1000 / 60 && n++ < 6) {
        if (sim) {
          if (!sim.advance(read)) {
            acc = 0;
            break;
          }
          r.lief = now;
        } else {
          const vorher = z;
          z = debug.nachTick(vorher, Kern.tick(z, [read(z)])); // ohne Debug-Modus unverändert
          const ms = Einstellungen.ruhig() ? 0 : halt(vorher, z, now);
          if (ms > 0) { acc = -ms; break; } // #102: bei harten Treffern steht das Bild einen Augenblick (nur allein)
        }
        acc -= 1000 / 60;
      }
      if (sim) {
        if (sim.gap > 2) sim.advance(read);
        mitspieler(r).forEach((l) => l.send());
        if ((!alleDirekt(r) || stockt(r)) && !r.busy && r.next > performance.now() + 240) poll(r);
        if (!r.retry && !beendet) status(r);
        z = sim.state;
        if (!beendet && sim.abweichung) {
          beendet = true;
          $("status").textContent = "Spiele laufen auseinander";
          abbruch("Spiele laufen auseinander", "Eure Rechner haben bei Schritt " + sim.abweichung.schritt + " verschiedene Spielstände berechnet (Prüfsumme " +
            sim.abweichung.eigene.toString(16) + " gegen " + sim.abweichung.fremde.toString(16) + " bei Spieler " + (sim.abweichung.platz + 1) + "). Der Run ist beendet. Startet eine neue Lobby.");
        } else if (!beendet && stockt(r, r.ohneLobby ? KLAGE_MS : AUFGEBEN_MS)) {
          beendet = true;
          abbruch("Verbindung verloren", "Von " + (liste(sim.wartetAuf) || "den anderen") + " kommt seit " + (r.ohneLobby ? KLAGE_MS : AUFGEBEN_MS) / 1000 + " Sekunden nichts mehr. Der Run ist beendet. Startet eine neue Lobby.");
        }
      }
      const stable = sim ? sim.stable : z;
      if (stable.neuFreigeschaltet.length > prevNew) {
        own = Kern.zuSpeichern(own, stable);
        frei.speichern(own);
      }
      prevNew = stable.neuFreigeschaltet.length;
      // Anonym mitzählen (#105): Ende des Laufs, im Koop nur der Host, nur wenn erlaubt; ein Fehler stört das Spiel nicht
      if (role === 0 && gezaehlt !== stable) {
        const lauf = Messung.bericht(gezaehlt, stable, BUILD);
        if (lauf && !debug?.an && Einstellungen.laden().zaehlen) api("lauf", { lauf }).catch(() => {});
        gezaehlt = stable;
      }
      // Boss Rush geschafft (#96): einmal mit der Bestzeit vergleichen, erst auf dem bestätigten Stand. Es zählt die Zahl der Personen bei Beginn.
      if (!stable.bossRush?.fertig) bestzeit = null;
      else if (!bestzeit) bestzeit = debug?.an ? { debug: true } : Speicher.merkeBossRush(stable.modus, stable.bossRush.figuren, stable.bossRush.ticks);
      if (ton && gehoert !== z) ton.abspielen(Ton.ereignisse(gehoert, z)); // Töne aus dem Vergleich alt/neu (angezeigter Stand: sofort hörbar)
      gehoert = z;
      if (musik) musik.schritt(z, now);
      Zeichnen.zeichne(ctx, sim ? view(z, now) : z, dpr, { meineFigur: role, zeiger, werte, eigene: own, bestzeit });
      if (debug) debug.zeichne(ctx, z, dpr);
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }
  if (location.hash.toLowerCase() === "#debug") debugOeffnen();
})();
