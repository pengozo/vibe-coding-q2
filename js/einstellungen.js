// Einstellungen (#106): Tasten, weniger Bewegung, Licht, Gefahrenmuster, anonymes Mitzählen. Gilt für beide Hüllen (offline und Online-Koop).
// Gespeichert im localStorage; darf der Browser nicht speichern (Rahmen der Lernplattform), gelten sie, bis die Seite neu lädt.
const Einstellungen = (function () {
  const SCHLUESSEL = "schulschluss-einstellungen";
  // Belegbare Tasten: Aktion -> { name, codes: Standardtasten (die erste ist die, auf die übersetzt wird) }. Werfen und Schlagen liegen auf der Maus; eine Taste dazu ist möglich.
  const AKTIONEN = {
    oben: { name: "Nach oben", codes: ["KeyW"] }, links: { name: "Nach links", codes: ["KeyA"] },
    unten: { name: "Nach unten", codes: ["KeyS"] }, rechts: { name: "Nach rechts", codes: ["KeyD"] },
    aktiv: { name: "Fähigkeit", codes: ["Space"] }, rolle: { name: "Rolle", codes: ["ShiftLeft", "ShiftRight"] },
    notfall: { name: "Notfallknopf", codes: ["KeyQ"] },
    werfen: { name: "Werfen (neben der Maus)", codes: ["Aktion:werfen"], leer: true }, schlagen: { name: "Schlagen (neben der Maus)", codes: ["Aktion:schlagen"], leer: true },
  };
  const FEST = /^(Escape|Enter|NumpadEnter|Tab|Digit[1-3]|Numpad[1-3]|KeyM|KeyV|KeyO|Comma|Period|F\d+|Meta.*|ContextMenu|OSLeft|OSRight)$/; // haben schon eine feste Bedeutung
  const STANDARD = { tasten: {}, bewegung: "auto", licht: "schwach", muster: false, zaehlen: true };
  const ERLAUBT = { bewegung: ["auto", "normal", "weniger"], licht: ["schwach", "aus"] };
  let werte = null, dialog = null, wartet = null;

  // Nur bekannte, gültige Angaben übernehmen (kaputter Speicher schadet nicht)
  function bereinigt(roh) {
    const w = { ...STANDARD, tasten: {} };
    if (!roh || typeof roh !== "object") return w;
    for (const k in ERLAUBT) if (ERLAUBT[k].includes(roh[k])) w[k] = roh[k];
    for (const k of ["muster", "zaehlen"]) if (typeof roh[k] === "boolean") w[k] = roh[k];
    const belegt = new Set();
    for (const a in AKTIONEN) {
      const c = roh.tasten && roh.tasten[a];
      if (typeof c === "string" && /^[A-Za-z0-9]{1,24}$/.test(c) && !FEST.test(c) && !belegt.has(c)) { w.tasten[a] = c; belegt.add(c); }
    }
    return w;
  }
  function laden() {
    if (werte) return werte;
    try { werte = bereinigt(JSON.parse(localStorage.getItem(SCHLUESSEL))); } catch (fehler) { werte = bereinigt(null); }
    return werte;
  }
  function setzen(neu) {
    werte = bereinigt({ ...laden(), ...neu });
    try { localStorage.setItem(SCHLUESSEL, JSON.stringify(werte)); return true; } catch (fehler) { return false; }
  }

  // Tasten einer Aktion: die eigene oder die Standardtasten
  const codesVon = (aktion, w = laden()) => (w.tasten[aktion] ? [w.tasten[aktion]] : AKTIONEN[aktion].codes);
  // Gedrückte Taste -> Standardtaste des Spiels: Die eigene Belegung wirkt wie die Standardtaste; eine Standardtaste, die umbelegt wurde, tut im Spiel nichts mehr.
  function uebersetze(code) {
    const w = laden();
    for (const a in AKTIONEN) if (w.tasten[a] === code) return AKTIONEN[a].codes[0];
    for (const a in AKTIONEN) if (w.tasten[a] && AKTIONEN[a].codes.includes(code)) return "";
    return code;
  }
  // Belegt eine Aktion neu. Liegt die Taste schon auf einer anderen Aktion, tauschen beide. Liefert { ok, grund, tasten }.
  function belege(w, aktion, code) {
    if (!AKTIONEN[aktion] || typeof code !== "string" || !code || FEST.test(code)) return { ok: false, grund: "Diese Taste hat schon eine feste Aufgabe.", tasten: w.tasten };
    const tasten = { ...w.tasten }, bisher = codesVon(aktion, w)[0];
    const andere = Object.keys(AKTIONEN).find((a) => a !== aktion && codesVon(a, w).includes(code));
    const lege = (a, c) => { if (AKTIONEN[a].codes.includes(c) || c.startsWith("Aktion:")) delete tasten[a]; else tasten[a] = c; };
    if (andere) { // die andere Aktion bekommt meine bisherige Taste; hatte ich keine (Werfen, Schlagen), geht es nicht
      if (bisher.startsWith("Aktion:")) return { ok: false, grund: "Die Taste gehört schon zu „" + AKTIONEN[andere].name + "“.", tasten: w.tasten };
      lege(andere, bisher);
    }
    lege(aktion, code);
    return { ok: true, tasten };
  }
  // Lesbarer Name einer Taste
  function tastenName(code) {
    if (code.startsWith("Aktion:")) return "–";
    const n = { Space: "Leertaste", ShiftLeft: "Shift", ShiftRight: "Shift", ControlLeft: "Strg", ControlRight: "Strg rechts", AltLeft: "Alt", AltRight: "AltGr", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
      Backspace: "Rücktaste", CapsLock: "Feststelltaste", KeyY: "Z", KeyZ: "Y", Minus: "ß", BracketLeft: "Ü", Semicolon: "Ö", Quote: "Ä", Slash: "-", Backquote: "^", IntlBackslash: "<" }[code]; // deutsche Tastatur
    return n || code.replace(/^Key|^Digit/, "").replace(/^Numpad/, "Ziffernblock ");
  }
  const taste = (aktion) => tastenName(codesVon(aktion)[0]);

  const wenigerImSystem = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (fehler) { return false; } };
  const ruhig = () => laden().bewegung === "weniger" || (laden().bewegung === "auto" && wenigerImSystem());

  // ---------- Fenster ----------
  const el = (art, text, eigenschaften) => Object.assign(document.createElement(art), text === undefined ? {} : { textContent: text }, eigenschaften);
  const STIL = ".spielfenster{background:#1d2029;color:#e8eaf0;border:3px solid #cfd3dc;border-radius:12px;padding:14px 18px;width:min(94vw,620px);max-height:92vh;overflow:auto;box-sizing:border-box;font:1rem sans-serif}" +
    ".spielfenster::backdrop{background:#000a}.spielfenster h2{margin:0 0 8px;font-size:1.4rem;color:#ffd23f}.spielfenster h3{margin:14px 0 6px;font-size:1.1rem}.spielfenster p{margin:6px 0;font-size:.95rem;display:block}" +
    ".spielfenster button{font:bold 1rem sans-serif;color:#fff;background:#3a4150;border:2px solid #cfd3dc;border-radius:8px;padding:7px 12px;cursor:pointer}.spielfenster button:hover,.spielfenster button:focus-visible{background:#5a6275;outline:3px solid #ffd23f}" +
    ".spielfenster button.haupt{color:#14161c;background:#ffd23f}.spielfenster label{display:flex;gap:10px;align-items:center;margin:8px 0;cursor:pointer}.spielfenster input[type=checkbox]{width:22px;height:22px;flex:none}" +
    ".spielfenster input[type=text]{font:bold 1.2rem monospace;width:11em;max-width:60vw;color:#fff;background:#14161c;border:2px solid #cfd3dc;border-radius:8px;padding:7px 10px}" +
    ".spielfenster .tasten{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:6px 18px}.spielfenster .tasten div{display:flex;justify-content:space-between;align-items:center;gap:8px}.spielfenster .tasten button{min-width:112px}" +
    ".spielfenster .wartet{background:#ffd23f!important;color:#14161c}.spielfenster .reihe{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}.spielfenster .status{min-height:1.3em;color:#ffd23f}";
  // Ein leeres Fenster über dem Spiel. Tasten darin erreichen das Spiel nicht.
  function fenster(titel) {
    if (!document.getElementById("spielfenster-stil")) document.head.append(el("style", STIL, { id: "spielfenster-stil" }));
    const d = el("dialog", undefined, { className: "spielfenster", tabIndex: -1 }); // tabIndex: ein Klick daneben lässt den Fokus im Fenster
    d.append(el("h2", titel));
    for (const art of ["keydown", "keyup", "pointerdown", "pointerup"]) d.addEventListener(art, (e) => e.stopPropagation());
    (document.fullscreenElement || document.body).append(d);
    d.addEventListener("close", () => { d.remove(); if (dialog === d) dialog = null; wartet = null; const l = document.getElementById("leinwand"); if (l && l.tabIndex >= 0) l.focus(); });
    if (dialog) dialog.close();
    window.dispatchEvent(new Event("blur")); // gehaltene Tasten loslassen, sonst läuft die Figur weiter
    dialog = d;
    return d;
  }
  function oeffnen() {
    const d = fenster("Einstellungen"), status = el("p", "", { className: "status" });
    status.setAttribute("role", "status");
    const speichern = (neu) => { if (!setzen(neu)) status.textContent = "Gilt, bis die Seite neu lädt (der Browser darf hier nicht speichern)."; };
    d.append(el("p", "Taste ändern: Knopf anklicken, dann die neue Taste drücken."));
    const feld = el("div", undefined, { className: "tasten" }), knoepfe = {};
    const zeigen = () => { for (const a in knoepfe) { knoepfe[a].textContent = wartet === a ? "Taste drücken …" : taste(a); knoepfe[a].classList.toggle("wartet", wartet === a); } };
    for (const a in AKTIONEN) {
      const zeile = el("div"), k = el("button", "", { type: "button" });
      k.setAttribute("aria-label", "Taste für " + AKTIONEN[a].name);
      k.addEventListener("click", () => { wartet = a; k.focus(); status.textContent = AKTIONEN[a].leer ? "Rücktaste: keine Taste" : ""; zeigen(); });
      knoepfe[a] = k;
      zeile.append(el("span", AKTIONEN[a].name), k);
      feld.append(zeile);
    }
    d.addEventListener("keydown", (e) => {
      if (!wartet) return;
      e.preventDefault();
      if (e.code === "Escape") { wartet = null; zeigen(); return; }
      if (e.code === "Backspace" && AKTIONEN[wartet].leer) { const t = { ...laden().tasten }; delete t[wartet]; speichern({ tasten: t }); wartet = null; zeigen(); return; }
      const r = belege(laden(), wartet, e.code);
      status.textContent = r.ok ? "" : r.grund;
      if (r.ok) { ebenBelegt = e.code; wartet = null; speichern({ tasten: r.tasten }); }
      zeigen();
    });
    let ebenBelegt = ""; // das Loslassen der Leertaste darf den Knopf nicht noch einmal drücken
    d.addEventListener("keyup", (e) => { if (e.code === ebenBelegt) e.preventDefault(); ebenBelegt = ""; });
    d.addEventListener("cancel", (e) => { if (wartet) { e.preventDefault(); wartet = null; zeigen(); } });
    const haken = (text, an, tun) => { const l = el("label"), h = el("input", undefined, { type: "checkbox", checked: an }); h.addEventListener("change", () => tun(h.checked)); l.append(h, el("span", text)); return l; };
    d.append(feld, el("h3", "Bild"),
      haken("Weniger Bewegung: kein Wackeln, kein Federn, kein Flimmern", ruhig(), (an) => speichern({ bewegung: an ? "weniger" : "normal" })),
      haken("Lichteffekte zeigen", laden().licht !== "aus", (an) => speichern({ licht: an ? "schwach" : "aus" })),
      haken("Gefahren mit Muster: auch ohne Rot-Grün-Unterschied zu erkennen", laden().muster, (an) => speichern({ muster: an })),
      el("h3", "Mitzählen"),
      haken("Läufe im Online-Spiel anonym zählen: nur wo und wie sie enden, ohne Namen", laden().zaehlen, (an) => speichern({ zaehlen: an })), status);
    const reihe = el("div", undefined, { className: "reihe" }), fertig = el("button", "Fertig", { type: "button", className: "haupt" }), zurueck = el("button", "Tasten zurücksetzen", { type: "button" });
    fertig.addEventListener("click", () => d.close());
    zurueck.addEventListener("click", () => { speichern({ tasten: {} }); wartet = null; zeigen(); });
    reihe.append(fertig, zurueck);
    d.append(reihe);
    zeigen();
    d.showModal();
  }

  return { SCHLUESSEL, AKTIONEN, STANDARD, bereinigt, laden, setzen, uebersetze, belege, codesVon, tastenName, taste, ruhig, fenster, oeffnen, el,
           get offen() { return dialog !== null; }, vergessen() { werte = null; } };
})();
if (typeof module !== "undefined") module.exports = Einstellungen;
