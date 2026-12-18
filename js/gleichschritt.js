// Gleichschritt (Lockstep) für den Koop (#28): rein, ohne Netz, ohne Uhr, ohne DOM.
// Jeder Teilnehmer rechnet den Kern selbst. Ein Kern-Tick läuft erst, wenn die Eingaben BEIDER Spieler für diesen Schritt da sind.
// Die eigene Eingabe wird erst abgeholt, wenn ein Schritt wirklich läuft, und gilt d Schritte später (Eingabeverzögerung).
// Alle Funktionen geben einen neuen Zustand zurück und verändern nichts. Der Teilnehmer besteht nur aus JSON-Daten.
//
// Ablauf in der Hülle (je Bild, solange Zeit für einen Tick da ist):
//   r = Gleichschritt.takt(teilnehmer, zustand, () => eingaben(zustand)[0], Kern.tick);
//   (eingabe.js liefert immer genau EINE Eingabe: [0] ist die der eigenen Tastatur und Maus. Für die Blickrichtung rechnet die Hülle
//    mit der eigenen Figur zustand.spieler[teilnehmer.ich]; zum Kern gehen ohnehin nur die abgeholten Eingaben beider Teilnehmer.)
//   teilnehmer = r.teilnehmer; zustand = r.zustand; r.senden.forEach(sende);   // r.gelaufen: ist ein Schritt gelaufen?
//   beim Empfang: teilnehmer = Gleichschritt.empfange(teilnehmer, nachricht);
// Nachricht auf der Leitung: ["e", absender, schritt, bits, wahl + 1, zielX * 256, zielY * 256] (nur ganze Zahlen).
// Der Absender (0 oder 1) steht in der Nachricht: ein zurückgespieltes Echo der eigenen Nachricht wird nicht als Eingabe des Mitspielers abgelegt.
// lokal gibt bei einer zweiten Eingabe im selben Schritt { abgelehnt: true } zurück; takt holt dann gar nichts ab, so geht kein Klick verloren.
var Gleichschritt = (function () {
  var RASTER = 256; // Ziel auf 1/256 Kachel gerastert (exakte Binärbrüche)
  var TASTEN = ["oben", "unten", "links", "rechts", "werfen", "schlagen", "bestaetigen"]; // Bit 0 bis 6; Bit 7: Ziel vorhanden; Bit 8: aktiv; Bit 9: Rolle
  var ZIEL_BIT = 128;
  var AKTIV_BIT = 256; // Bit 8: aktive Fähigkeit auslösen (Leertaste, #42)
  var ROLLE_BIT = 512; // Bit 9: Ausweichrolle (Shift, #53)
  var MAX_VERZOEGERUNG = 30; // d höchstens 30 Schritte (eine halbe Sekunde); mehr spielt sich nicht mehr
  var WAHLEN = 3; // so viele Karten gibt es je Stufenaufstieg (Kern.AUSWAHL_ANZAHL; ein Test vergleicht beide)

  // Eingabe -> [bits, wahl + 1 (0 = keine), zielX, zielY]
  function kodiere(eingabe) {
    var e = eingabe || {};
    var bits = 0;
    TASTEN.forEach(function (taste, k) { if (e[taste]) bits |= 1 << k; });
    if (e.aktiv) bits |= AKTIV_BIT;
    if (e.rolle) bits |= ROLLE_BIT;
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
    var d = optionen && optionen.verzoegerung;
    if (!Number.isInteger(d) || d < 0 || d > MAX_VERZOEGERUNG) throw new Error("Gleichschritt.neu: verzoegerung muss eine ganze Zahl von 0 bis " + MAX_VERZOEGERUNG + " sein, nicht " + d);
    if (optionen.ich !== 0 && optionen.ich !== 1) throw new Error("Gleichschritt.neu: ich muss 0 oder 1 sein, nicht " + optionen.ich);
    var puffer = [{}, {}];
    for (var n = 0; n < d; n++) puffer[0][n] = puffer[1][n] = NEUTRAL;
    return { ich: optionen.ich, d: d, schritt: 0, eigene: d, puffer: puffer }; // eigene: Nummer des Schritts, für den die nächste eigene Eingabe gilt
  }

  // Sind die Eingaben beider Spieler für den nächsten Schritt da?
  function bereit(t) {
    return t.puffer[0][t.schritt] !== undefined && t.puffer[1][t.schritt] !== undefined;
  }

  // Eigene Eingabe abgeben: sie gilt für Schritt `eigene` (= schritt + d) und geht an den Mitspieler.
  // Mehr als eine pro Schritt wird abgelehnt: abgelehnt: true, nichts ändert sich (takt fragt darum vorher mit frei).
  function frei(t) { return t.eigene <= t.schritt + t.d; }
  function lokal(t, eingabe) {
    if (!frei(t)) return { teilnehmer: t, senden: [], abgelehnt: true };
    var code = kodiere(eingabe);
    var puffer = t.puffer.slice();
    puffer[t.ich] = Object.assign({}, puffer[t.ich]);
    puffer[t.ich][t.eigene] = code;
    return { teilnehmer: Object.assign({}, t, { puffer: puffer, eigene: t.eigene + 1 }), senden: [["e", t.ich, t.eigene].concat(code)] };
  }

  var ganz = function (v, von, bis) { return Number.isInteger(v) && v >= von && v <= bis; };
  function gueltig(m) {
    return Array.isArray(m) && m.length === 7 && m[0] === "e" && ganz(m[1], 0, 1) && ganz(m[2], 0, 2147483647) && ganz(m[3], 0, 1023) && ganz(m[4], 0, WAHLEN) && ganz(m[5], -32768, 32767) && ganz(m[6], -32768, 32767);
  }

  // Nachricht des Mitspielers: alte, doppelte und unverständliche werden ignoriert; die Reihenfolge ist egal (es wird nach Schrittnummer abgelegt).
  function empfange(t, nachricht) {
    if (!gueltig(nachricht)) return t;
    var n = nachricht[2], fremd = 1 - t.ich;
    // Der Mitspieler ist höchstens d Schritte vor uns und schickt d Schritte weiter voraus: n <= schritt + 2d; eins Reserve.
    if (nachricht[1] !== fremd || n < t.schritt || n > t.schritt + 2 * t.d + 2 || t.puffer[fremd][n] !== undefined) return t;
    var puffer = t.puffer.slice();
    puffer[fremd] = Object.assign({}, puffer[fremd]);
    puffer[fremd][n] = nachricht.slice(3);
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
    if (t.d === 0 && frei(t)) {
      var vorab = lokal(t, holeEingabe(zustand));
      t = vorab.teilnehmer;
      senden = vorab.senden;
    }
    if (!bereit(t)) return { teilnehmer: t, zustand: zustand, senden: senden, gelaufen: false };
    if (t.d > 0 && frei(t)) {
      var eigene = lokal(t, holeEingabe(zustand));
      t = eigene.teilnehmer;
      senden = eigene.senden;
    }
    var r = schritt(t, zustand, tick);
    return { teilnehmer: r.teilnehmer, zustand: r.zustand, senden: senden, gelaufen: true };
  }

  return { kodiere: kodiere, dekodiere: dekodiere, neu: neu, bereit: bereit, lokal: lokal, empfange: empfange, schritt: schritt, takt: takt, pruefsumme: pruefsumme, NEUTRAL: NEUTRAL, MAX_VERZOEGERUNG: MAX_VERZOEGERUNG, WAHLEN: WAHLEN };
})();
if (typeof module !== "undefined") module.exports = Gleichschritt;
