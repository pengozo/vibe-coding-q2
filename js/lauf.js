// Lauf wählen (#103): zufällig, Tageslauf (alle am selben Tag dasselbe) oder eigener Seed. Der Kern bekommt nur { seed, art, name } (siehe Kern, „Fester Lauf“).
const Lauf = (function () {
  const zwei = (n) => String(n).padStart(2, "0");
  // Text -> Zahl (FNV-1a, 31 Bit): gleiche Wörter geben auf jedem Rechner denselben Seed
  function ausText(text) {
    let h = 0x811c9dc5;
    for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193);
    return h & 0x7fffffff;
  }
  // Eingabe -> Lauf oder null (leer). Ziffern gelten als Zahl (so steht der Seed eines Zufallslaufs im Bild), alles andere als Wort; Groß- und Kleinschreibung und Leerzeichen am Rand zählen nicht.
  function eigener(eingabe) {
    const text = String(eingabe || "").trim().replace(/\s+/g, " ").toUpperCase().slice(0, 24);
    if (!text) return null;
    const zahl = /^\d{1,10}$/.test(text) && Number(text) <= 0x7fffffff;
    return { seed: zahl ? Number(text) : ausText(text), art: "eigen", name: zahl ? String(Number(text)) : text };
  }
  function tag(datum) {
    const name = zwei(datum.getDate()) + "." + zwei(datum.getMonth() + 1) + "." + datum.getFullYear();
    return { seed: ausText("TAGESLAUF " + name), art: "tag", name };
  }
  const zufall = (zahl) => ({ seed: Math.abs(Math.floor(zahl)) % 1000000, art: "zufall" });
  // Anzeige: "Tageslauf 22.12.2026", "Seed Q2" oder null (kein Lauf, z. B. im Online-Koop)
  const text = (zustand) => (!zustand.lauf ? null : zustand.lauf.art === "tag" ? "Tageslauf " + zustand.lauf.name : "Seed " + zustand.lauf.name);

  // Fenster zur Wahl; tun(lauf) startet ihn. laeuft: Es läuft gerade ein Run (dann steht da, dass er endet).
  function oeffnen(tun, laeuft) {
    const el = Einstellungen.el, d = Einstellungen.fenster("Lauf wählen"), heute = tag(new Date());
    const los = (lauf) => { d.close(); tun(lauf); };
    const reihe = (knopf, erklaerung) => { const r = el("div", undefined, { className: "reihe" }); r.append(knopf, el("span", erklaerung)); return r; };
    const knopf = (text, lauf, haupt) => { const k = el("button", text, { type: "button", className: haupt ? "haupt" : "" }); k.addEventListener("click", () => los(lauf())); return k; };
    if (laeuft) d.append(el("p", "Der laufende Run endet dann."));
    d.append(reihe(knopf("Tageslauf " + heute.name, () => tag(new Date()), true), "Heute für alle gleich: Räume, Gegner und Funde."),
      reihe(knopf("Zufälliger Lauf", () => zufall(Date.now())), "Jedes Mal anders."));
    const form = el("div", undefined, { className: "reihe" }), feld = el("input", undefined, { type: "text", maxLength: 24, placeholder: "Seed", autocomplete: "off", spellcheck: false }), start = el("button", "Mit Seed starten", { type: "button" });
    feld.setAttribute("aria-label", "Seed: eine Zahl oder ein Wort");
    const status = el("p", "", { className: "status" });
    form.append(feld, start);
    const absenden = () => { const lauf = eigener(feld.value); if (lauf) los(lauf); else status.textContent = "Gib eine Zahl oder ein Wort ein."; };
    start.addEventListener("click", absenden); // kein Formular: der Rahmen der Lernplattform schickt keine ab (#84)
    feld.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); absenden(); } });
    d.append(el("h3", "Eigener Seed"), form, el("p", "Zahl oder Wort. Wer denselben Seed eingibt, spielt denselben Lauf. Der Seed steht in der Pause und am Ende im Bild."),
      el("p", "Im Tageslauf und mit eigenem Seed sind alle Gegenstände dabei, auch gesperrte. Nur dann ist es für alle gleich."), status);
    const zu = el("button", "Abbrechen", { type: "button" });
    zu.addEventListener("click", () => d.close());
    d.append(zu);
    d.showModal();
  }
  return { ausText, eigener, tag, zufall, text, oeffnen };
})();
if (typeof module !== "undefined") module.exports = Lauf;
