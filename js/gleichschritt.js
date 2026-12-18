// Gleichschritt: das Leitungsformat des Online-Koops (#19, #28). Rein, ohne Netz, ohne Uhr, ohne DOM.
// Jeder Teilnehmer rechnet den Kern selbst; übertragen werden nur Eingaben als vier ganze Zahlen:
//   [bits, wahl + 1 (0 = keine), zielX * 256, zielY * 256]
// Auch der eigene Rechner spielt mit der gerasterten Eingabe (erst kodieren, dann dekodieren), sonst zielen beide um Bruchteile verschieden.
// pruefsumme(zustand) ist die Messlatte für #21: beide Rechner vergleichen sie regelmäßig.
// Entscheidung (PR #51): Es gibt EINEN Netzcode-Weg. Wann welcher Schritt läuft, Vorhersage und Zurückspulen stehen in online/synchron.js.
// Der frühere reine Gleichschritt mit Eingabeverzögerung (neu, lokal, empfange, schritt, takt) ist entfernt: er hält an, sobald eine Eingabe
// fehlt, und wäre über die Lobby als Ersatzweg (ein Paket alle ca. 80 ms) nicht spielbar gewesen. Begründung: docs/koop-plan.md, Abschnitt 2.
var Gleichschritt = (function () {
  var RASTER = 256; // Ziel auf 1/256 Kachel gerastert (exakte Binärbrüche)
  var TASTEN = ["oben", "unten", "links", "rechts", "werfen", "schlagen", "bestaetigen"]; // Bit 0 bis 6; Bit 7: Ziel vorhanden; Bit 8: aktiv; Bit 9: Rolle; Bit 10: Notfall
  var ZIEL_BIT = 128;
  var AKTIV_BIT = 256; // Bit 8: aktive Fähigkeit auslösen (Leertaste, #42)
  var ROLLE_BIT = 512; // Bit 9: Ausweichrolle (Shift, #53)
  var NOTFALL_BIT = 1024; // Bit 10: Notfallknopf (Taste Q, #58)
  var WAHLEN = 3; // so viele Karten gibt es je Stufenaufstieg (Kern.AUSWAHL_ANZAHL; ein Test vergleicht beide)

  // Eingabe -> [bits, wahl + 1 (0 = keine), zielX, zielY]
  function kodiere(eingabe) {
    var e = eingabe || {};
    var bits = 0;
    TASTEN.forEach(function (taste, k) { if (e[taste]) bits |= 1 << k; });
    if (e.aktiv) bits |= AKTIV_BIT;
    if (e.rolle) bits |= ROLLE_BIT;
    if (e.notfall) bits |= NOTFALL_BIT;
    var hatZiel = !!e.ziel && typeof e.ziel.x === "number" && typeof e.ziel.y === "number" && isFinite(e.ziel.x) && isFinite(e.ziel.y);
    // geklemmt auf den Bereich, den gueltig annimmt; "+ 0" macht aus -0 eine 0. Alles, was kodiere liefert, ist gültig.
    var raster = function (v) { return Math.max(-32768, Math.min(32767, Math.round(v * RASTER))) + 0; };
    return [bits | (hatZiel ? ZIEL_BIT : 0), Number.isInteger(e.wahl) && e.wahl >= 0 && e.wahl < WAHLEN ? e.wahl + 1 : 0, hatZiel ? raster(e.ziel.x) : 0, hatZiel ? raster(e.ziel.y) : 0];
  }

  // [bits, wahl + 1, zielX, zielY] -> Eingabe wie der Kern sie erwartet (ohne Pause: im Koop gibt es keine)
  function dekodiere(zahlen) {
    var e = {};
    TASTEN.forEach(function (taste, k) { e[taste] = (zahlen[0] & (1 << k)) !== 0; });
    e.aktiv = (zahlen[0] & AKTIV_BIT) !== 0;
    e.rolle = (zahlen[0] & ROLLE_BIT) !== 0;
    e.notfall = (zahlen[0] & NOTFALL_BIT) !== 0;
    e.ziel = zahlen[0] & ZIEL_BIT ? { x: zahlen[2] / RASTER, y: zahlen[3] / RASTER } : null;
    if (zahlen[1] > 0) e.wahl = zahlen[1] - 1;
    e.pause = false;
    return e;
  }

  var NEUTRAL = kodiere({});

  // Prüfsumme über den ganzen Zustand (FNV-1a, 32 Bit, nur Ganzzahl-Rechnung)
  function pruefsumme(zustand) {
    var text = JSON.stringify(zustand);
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  // Ist das ein Zug, wie kodiere ihn liefert? (Prüfung für alles, was von der Leitung kommt)
  var ganz = function (v, von, bis) { return Number.isInteger(v) && v >= von && v <= bis; };
  function zugGueltig(z) {
    return Array.isArray(z) && z.length === 4 && ganz(z[0], 0, 2047) && ganz(z[1], 0, WAHLEN) && ganz(z[2], -32768, 32767) && ganz(z[3], -32768, 32767);
  }

  return { kodiere: kodiere, dekodiere: dekodiere, zugGueltig: zugGueltig, pruefsumme: pruefsumme, NEUTRAL: NEUTRAL, WAHLEN: WAHLEN };
})();
if (typeof module !== "undefined") module.exports = Gleichschritt;
