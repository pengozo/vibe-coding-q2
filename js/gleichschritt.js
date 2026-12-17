// Gleichschritt (Lockstep) für den Koop (#28): rein, ohne Netz, ohne Uhr, ohne DOM.
// Jeder Teilnehmer rechnet den Kern selbst. Ein Kern-Tick läuft erst, wenn die Eingaben BEIDER Spieler für diesen Schritt da sind.
// Die eigene Eingabe wird erst abgeholt, wenn ein Schritt wirklich läuft, und gilt d Schritte später (Eingabeverzögerung).
// Alle Funktionen geben einen neuen Zustand zurück und verändern nichts. Der Teilnehmer besteht nur aus JSON-Daten.
//
// Ablauf in der Hülle (je Bild, solange Zeit für einen Tick da ist):
//   r = Gleichschritt.takt(teilnehmer, zustand, () => eingaben(zustand)[eigenerIndex], Kern.tick);
//   teilnehmer = r.teilnehmer; zustand = r.zustand; r.senden.forEach(sende);   // r.gelaufen: ist ein Schritt gelaufen?
//   beim Empfang: teilnehmer = Gleichschritt.empfange(teilnehmer, nachricht);
// Nachricht auf der Leitung: ["e", schritt, bits, wahl + 1, zielX * 256, zielY * 256] (nur ganze Zahlen).
var Gleichschritt = (function () {
  var RASTER = 256; // Ziel auf 1/256 Kachel gerastert (exakte Binärbrüche)
  var TASTEN = ["oben", "unten", "links", "rechts", "werfen", "schlagen", "bestaetigen"]; // Bit 0 bis 6; Bit 7: Ziel vorhanden
  var ZIEL_BIT = 128;
  var MAX_VORAUS = 256; // so weit im Voraus nimmt empfange Nachrichten an (der Mitspieler kann höchstens d + 1 voraus sein)

  // Eingabe -> [bits, wahl + 1 (0 = keine), zielX, zielY]
  function kodiere(eingabe) {
    var e = eingabe || {};
    var bits = 0;
    TASTEN.forEach(function (taste, k) { if (e[taste]) bits |= 1 << k; });
    var hatZiel = !!e.ziel && isFinite(e.ziel.x) && isFinite(e.ziel.y);
    var raster = function (v) { return Math.max(-32768, Math.min(32767, Math.round(v * RASTER))); };
    return [bits | (hatZiel ? ZIEL_BIT : 0), Number.isInteger(e.wahl) && e.wahl >= 0 ? e.wahl + 1 : 0, hatZiel ? raster(e.ziel.x) : 0, hatZiel ? raster(e.ziel.y) : 0];
  }

  // [bits, wahl + 1, zielX, zielY] -> Eingabe wie der Kern sie erwartet (ohne Pause: im Koop gibt es keine)
  function dekodiere(zahlen) {
    var e = {};
    TASTEN.forEach(function (taste, k) { e[taste] = (zahlen[0] & (1 << k)) !== 0; });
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

  // ich: 0 oder 1 (Index der eigenen Figur), verzoegerung: d >= 0. Die Schritte 0 bis d - 1 laufen für beide ohne Eingabe.
  function neu(optionen) {
    var d = optionen.verzoegerung;
    var puffer = [{}, {}];
    for (var n = 0; n < d; n++) puffer[0][n] = puffer[1][n] = NEUTRAL;
    return { ich: optionen.ich, d: d, schritt: 0, eigene: d, puffer: puffer }; // eigene: Nummer des Schritts, für den die nächste eigene Eingabe gilt
  }

  // Sind die Eingaben beider Spieler für den nächsten Schritt da?
  function bereit(t) {
    return t.puffer[0][t.schritt] !== undefined && t.puffer[1][t.schritt] !== undefined;
  }

  // Eigene Eingabe abgeben: sie gilt für Schritt `eigene` (= schritt + d) und geht an den Mitspieler. Mehr als eine pro Schritt wird abgelehnt.
  function lokal(t, eingabe) {
    if (t.eigene > t.schritt + t.d) return { teilnehmer: t, senden: [] };
    var code = kodiere(eingabe);
    var puffer = t.puffer.slice();
    puffer[t.ich] = Object.assign({}, puffer[t.ich]);
    puffer[t.ich][t.eigene] = code;
    return { teilnehmer: Object.assign({}, t, { puffer: puffer, eigene: t.eigene + 1 }), senden: [["e", t.eigene].concat(code)] };
  }

  var ganz = function (v, von, bis) { return Number.isInteger(v) && v >= von && v <= bis; };
  function gueltig(m) {
    return Array.isArray(m) && m.length === 6 && m[0] === "e" && ganz(m[1], 0, 2147483647) && ganz(m[2], 0, 255) && ganz(m[3], 0, 4) && ganz(m[4], -32768, 32767) && ganz(m[5], -32768, 32767);
  }

  // Nachricht des Mitspielers: alte, doppelte und unverständliche werden ignoriert; die Reihenfolge ist egal (es wird nach Schrittnummer abgelegt).
  function empfange(t, nachricht) {
    if (!gueltig(nachricht)) return t;
    var n = nachricht[1], fremd = 1 - t.ich;
    if (n < t.schritt || n > t.schritt + MAX_VORAUS || t.puffer[fremd][n] !== undefined) return t;
    var puffer = t.puffer.slice();
    puffer[fremd] = Object.assign({}, puffer[fremd]);
    puffer[fremd][n] = nachricht.slice(2);
    return Object.assign({}, t, { puffer: puffer });
  }

  // Ein Kern-Tick, nur wenn beide Eingaben für den Schritt da sind. Beide spielen die gerasterten Werte. Sonst bleibt alles, wie es ist.
  function schritt(t, zustand, tick) {
    if (!bereit(t)) return { teilnehmer: t, zustand: zustand, gelaufen: false };
    var n = t.schritt;
    var neuerZustand = tick(zustand, [dekodiere(t.puffer[0][n]), dekodiere(t.puffer[1][n])]);
    var puffer = [Object.assign({}, t.puffer[0]), Object.assign({}, t.puffer[1])];
    delete puffer[0][n];
    delete puffer[1][n];
    return { teilnehmer: Object.assign({}, t, { schritt: n + 1, puffer: puffer }), zustand: neuerZustand, gelaufen: true };
  }

  // Alles für einen Takt: holeEingabe(zustand) wird nur aufgerufen, wenn ein Schritt läuft (so geht kein Ein-Tick-Klick beim Warten verloren).
  // Ausnahme d = 0: Die eigene Eingabe muss schon vor dem Schritt raus, sonst warten beide aufeinander; sie bleibt aber im Puffer und geht nicht verloren.
  function takt(t, zustand, holeEingabe, tick) {
    var senden = [];
    if (t.d === 0 && t.eigene <= t.schritt) {
      var vorab = lokal(t, holeEingabe(zustand));
      t = vorab.teilnehmer;
      senden = vorab.senden;
    }
    if (!bereit(t)) return { teilnehmer: t, zustand: zustand, senden: senden, gelaufen: false };
    if (t.d > 0) {
      var eigene = lokal(t, holeEingabe(zustand));
      t = eigene.teilnehmer;
      senden = eigene.senden;
    }
    var r = schritt(t, zustand, tick);
    return { teilnehmer: r.teilnehmer, zustand: r.zustand, senden: senden, gelaufen: true };
  }

  return { kodiere: kodiere, dekodiere: dekodiere, neu: neu, bereit: bereit, lokal: lokal, empfange: empfange, schritt: schritt, takt: takt, pruefsumme: pruefsumme, NEUTRAL: NEUTRAL };
})();
if (typeof module !== "undefined") module.exports = Gleichschritt;
