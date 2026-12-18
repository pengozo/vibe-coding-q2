(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  $("home").inert = false;
  const heroes = [...document.querySelectorAll(".hero")],
    names = heroes.map((b) => b.lastElementChild.textContent);
  let skin = 1,
    room = null,
    playing = false,
    requesting = false,
    sound = false,
    audio;
  function tone(freq = 500) {
    if (!sound) return;
    try {
      audio ??= new AudioContext();
      audio.resume();
      const o = audio.createOscillator(),
        v = audio.createGain();
      o.type = "square";
      o.frequency.value = freq;
      o.connect(v);
      v.connect(audio.destination);
      v.gain.setValueAtTime(0.035, audio.currentTime);
      v.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.14);
      o.start();
      o.stop(audio.currentTime + 0.15);
    } catch {}
  }
  $("sound").onclick = () => {
    sound = !sound;
    const label = sound ? "Ton ausschalten" : "Ton einschalten";
    $("sound").title = label;
    $("sound").setAttribute("aria-label", label);
    $("waves").setAttribute("d", sound ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "M16 9l6 6m0-6-6 6");
    tone();
  };
  $("help").onclick = () => $("manual").showModal();
  $("closeHelp").onclick = () => $("manual").close();
  heroes.forEach((btn, i) => {
    btn.onclick = () => {
      skin = i + 1;
      heroes.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      tone(300 + i * 90);
    };
  });
  function msg(text) {
    $("error").textContent = text;
  }
  function joinMode(on) {
    $("actions").hidden = $("solo").hidden = on;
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
    history.replaceState(null, "", "/");
  };
  $("create").onclick = () => enter(false);
  $("joinForm").onsubmit = (e) => {
    e.preventDefault();
    enter(true);
  };
  $("solo").onclick = () => begin(null);
  $("leave").onclick = () => leave();
  $("exit").onclick = () => leave();
  $("start").onclick = () => {
    if (room && !room.role && room.second) {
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
  $("invite").onclick = () => copy(location.origin + "/?lobby=" + room.code);
  $("copyCode").onclick = () => copy(room.code);
  async function api(action, data, leaving = false) {
    const r = await fetch("/api/lobby", {
      method: "POST",
      headers: { "content-type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ action, ...data }),
      keepalive: leaving,
      signal: leaving ? undefined : AbortSignal.timeout(7000),
    });
    const payload = await r.json();
    if (!r.ok) {
      const err = new Error(payload.message || "Die Lobby ist nicht erreichbar.");
      err.code = r.status;
      throw err;
    }
    return payload;
  }
  function credentials(r) {
    return { role: r.role, code: r.code, token: r.token };
  }
  function disconnect() {
    if (!room) return;
    const old = room;
    room = null;
    clearTimeout(old.timer);
    old.link?.close();
    api("leave", credentials(old), true).catch(() => {});
  }
  function leave(reason = "") {
    disconnect();
    if (playing) {
      location.replace(reason ? "/?ende=1" : "/");
      return;
    }
    $("waiting").hidden = true;
    $("select").hidden = false;
    joinMode(false);
    msg(reason);
    history.replaceState(null, "", "/");
  }
  if (new URLSearchParams(location.search).has("ende")) {
    msg("Verbindung beendet. Erstelle eine neue Lobby oder tritt erneut bei.");
    history.replaceState(null, "", "/");
  }
  window.addEventListener("pagehide", () => disconnect());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.replace("/");
  });
  async function enter(join) {
    if (requesting || room || playing) return;
    const code = $("code").value.trim().toUpperCase();
    if (join && code.length !== 6) return msg("Bitte gib einen sechsstelligen Code ein.");
    requesting = true;
    msg(join ? "Lobby wird gesucht …" : "Lobby wird erstellt …");
    for (const b of document.querySelectorAll("#select button")) b.disabled = true;
    try {
      const data = await api(join ? "join" : "create", { skin, code });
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
  function renderRoom() {
    const r = room;
    $("copyCode").textContent = r.code;
    $("p1").src = "/grafik/figuren/spieler-" + r.first + ".png";
    $("p2").src = r.second ? "/grafik/figuren/spieler-" + r.second + ".png" : "/grafik/figuren/geist.png";
    $("p2").style.opacity = r.second ? "1" : ".45";
    $("name1").textContent = names[r.first - 1] + (!r.role ? " · Du" : " · Host");
    $("name2").textContent = r.second ? names[r.second - 1] + (r.role ? " · Du" : "") : "Frei";
    $("message").textContent = r.role
      ? "Du bist dabei. Der Host startet das Spiel."
      : r.second
        ? "Ihr seid zu zweit. Bereit?"
        : "Teile den Link oder den Code mit einer zweiten Person.";
    $("start").hidden = $("invite").hidden = !!r.role;
    $("start").disabled = !r.second || !!r.startWanted;
  }
  // Die Lobby vermittelt eine WebRTC-Verbindung ohne externe STUN- oder TURN-Dienste.
  // Wenn keine direkte Route verfügbar ist, überträgt die Lobby weiter die Eingaben.
  function quickLink(r) {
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
          const p = JSON.parse(e.data);
          if (
            !Array.isArray(p.moves) ||
            p.moves.length > 128 ||
            !p.moves.every(
              (m) =>
                Array.isArray(m) &&
                m.length === 4 &&
                m.every(Number.isInteger) &&
                m[0] >= 0 &&
                m[0] < 256 &&
                m[1] >= 0 &&
                m[1] <= 3 &&
                Math.abs(m[2]) <= 32768 &&
                Math.abs(m[3]) <= 32768,
            )
          )
            return;
          sim.receive(p);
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
      if (!stopped && pc.localDescription?.sdp.length < 8000) signal = pc.localDescription.sdp;
    }
    try {
      pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: "max-bundle" });
      if (r.role) pc.ondatachannel = (e) => attach(e.channel);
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
        if (!sdp && accepted && r.role) signal = null;
        if (!sdp || accepted || stopped || typeof sdp !== "string" || sdp.length >= 8000) return;
        accepted = true;
        try {
          if (!sdp.includes("m=application") || /m=(audio|video)/.test(sdp)) return close();
          await pc.setRemoteDescription({ type: r.role ? "offer" : "answer", sdp });
          if (r.role) await publish(await pc.createAnswer());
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
          channel.send(JSON.stringify(sim.packet()));
          this.sentTime = performance.now();
          sent = n;
        } catch {
          close();
        }
      },
    };
  }
  function status(r) {
    const txt =
      sim.gap <= -47 ? "Warte auf Mitspieler …" : (r.link?.active() ? "Direkt" : "Koop") + " · " + r.code;
    if ($("status").textContent !== txt) $("status").textContent = txt;
  }
  let sim = null;
  async function poll(r) {
    if (r.busy || r !== room) return;
    clearTimeout(r.timer);
    r.busy = true;
    const started = performance.now();
    try {
      const packet = sim ? { ...sim.packet(), signal: r.link?.signal } : undefined;
      const result = await api(r.startWanted && !playing ? "start" : "sync", { ...credentials(r), packet });
      if (r !== room) return;
      r.lastOk = performance.now();
      if (r.retry) {
        msg("");
        r.retry = false;
      }
      if (result.second !== r.second) {
        r.second = result.second;
        if (!r.second) r.startWanted = false;
        renderRoom();
        if (r.second) tone(830);
      }
      if (result.started && !playing) begin(r);
      if (sim && result.peer) {
        const remote = JSON.parse(result.peer);
        r.link?.accept(remote.signal);
        sim.receive(remote);
      }
      if (playing) status(r);
    } catch (e) {
      if (r !== room) return;
      if (e.code === 410 || e.code === 403 || e.fatal || performance.now() - r.lastOk > 30000)
        return leave(e.message);
      if (playing && !r.link?.active()) {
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
          ? r.link?.active()
            ? 2100
            : Math.max(8, 78 - (performance.now() - started))
          : r.startWanted
            ? 20
            : r.second
              ? 225
              : 700;
        r.next = performance.now() + delay;
        r.timer = setTimeout(() => poll(r), delay);
      }
    }
  }

  function spawn(seed, aussehen) {
    const count = aussehen.length;
    const z = Kern.neuesSpiel(seed, {
      phase: "spiel",
      aussehen,
      spielerAnzahl: count,
      freigeschaltet: count === 1 ? Speicher.laden() : [],
    });
    if (count === 2) {
      const s = z.spieler[0],
        x = Math.floor(s.x),
        y = Math.floor(s.y);
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (z.raum.kacheln[y + b]?.[x + a] === ".") {
          z.spieler[1].x += a;
          z.spieler[1].y += b;
          break;
        }
    }
    return z;
  }
  function begin(r) {
    if (playing) return;
    playing = true;
    tone(880);
    $("home").hidden = true;
    $("game").hidden = false;
    const canvas = $("leinwand"),
      ctx = canvas.getContext("2d", { alpha: false }),
      role = r?.role || 0,
      skins = r ? [r.first, r.second] : [skin];
    $("you").textContent = (r ? "P" + (role + 1) + " · " : "Solo · ") + names[skins[role] - 1];
    $("pause").hidden = !!r;
    $("status").textContent = r ? "Koop · " + r.code : "Esc · Pause";
    let z = spawn(r ? r.seed : Date.now() & 0x7fffffff, skins);
    const dpr = Zeichnen.anpassen(canvas, z.raum, 1);
    canvas.style.setProperty("--ratio", String(canvas.width / canvas.height));
    canvas.focus();
    const input = Eingabe.starten(window, canvas, role);
    let replay = false,
      werte = false;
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
    $("again").onclick = () => {
      replay = true;
      canvas.focus();
    };
    function read(state) {
      const e = input(state)[0];
      zeiger[role] = e.zeiger;
      if (replay) {
        e.bestaetigen = true;
        replay = false;
      }
      return e;
    }
    if (r) {
      sim = network(z, role, Kern, Gleichschritt);
      r.link = quickLink(r);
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
          i === role || r.link.active() ? 1 : 1 - Math.exp(-dt * 0.58),
        );
        return fraction === 1 ? s : { ...s, x: a.x + dx * fraction, y: a.y + dy * fraction };
      });
      return (shown = { ...state, spieler });
    }
    let drawn = null,
      drawnValues = false,
      last = 0,
      acc = 0,
      own = Speicher.laden(),
      prevNew = 0,
      oldKills = 0;
    function animate(now) {
      if (!playing || (r && room !== r)) return;
      acc += last ? Math.min(100, now - last) : 0;
      last = now;
      let n = 0;
      while (acc >= 1000 / 60 && n++ < 6) {
        if (sim) {
          if (!sim.advance(read)) {
            acc = 0;
            break;
          }
        } else z = Kern.tick(z, [read(z)]);
        acc -= 1000 / 60;
      }
      if (sim) {
        if (sim.gap > 2) sim.advance(read);
        r.link.send();
        if (!r.link.active() && !r.busy && r.next > performance.now() + 240) poll(r);
        if (!r.retry) status(r);
        z = sim.state;
      }
      const stable = sim ? sim.stable : z;
      if (stable.neuFreigeschaltet.length > prevNew) {
        own = Kern.zuSpeichern(own, stable);
        Speicher.speichern(own);
      }
      prevNew = stable.neuFreigeschaltet.length;
      if (stable.statistik.besiegt > oldKills) tone(stable.statistik.besiegt === 3 ? 990 : 360);
      oldKills = stable.statistik.besiegt;
      const hide = !(z.phase === "vorbei" || z.phase === "sieg") || z.sperre > 0;
      if ($("again").hidden !== hide) $("again").hidden = hide;
      if (drawn !== z || drawnValues !== werte || Zeichnen.version !== Bilder.version) {
        Zeichnen.version = Bilder.version;
        Zeichnen.zeichne(ctx, sim ? view(z, now) : z, dpr, { meineFigur: role, zeiger, werte, eigene: own });
        drawn = z;
        drawnValues = werte;
      }
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }
})();
