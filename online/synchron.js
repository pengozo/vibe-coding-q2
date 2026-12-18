// Synchron: der eine Netzcode-Weg des Online-Koops (#19, #21). Rein: ohne Netz, ohne Uhr, ohne DOM.
// Beide Rechner rechnen den Kern selbst und tauschen nur Eingaben (Format: js/gleichschritt.js).
// Vorhersage: Bis die Gegenseite antwortet, wird ihre letzte Bewegung fortgesetzt.
// Zurückspulen: Ab der ersten Abweichung werden beide Eingaben in fester Reihenfolge (Host, Gast) neu durchgespielt.
// Prüfsumme (#21): Alle PRUEF_ABSTAND bestätigten Schritte merkt sich jeder die Prüfsumme des bestätigten Zustands und schickt
// sie mit jedem Paket mit. Weichen die Summen für denselben Schritt ab, steht `abweichung` fest und es läuft kein Schritt mehr.
//
// Hülle (online.js):  sim = Synchron.neu(zustand, rolle, Kern, Gleichschritt)
//   je Bild: sim.advance(liesEingabe) -> false, wenn gewartet werden muss (die Eingabe wird dann NICHT abgeholt: kein Klick geht verloren)
//   senden:  sim.packet()   empfangen: sim.receive(paket)   anzeigen: sim.state   speichern: sim.stable   prüfen: sim.abweichung
var Synchron = (function () {
  var PRUEF_ABSTAND = 60; // bestätigte Schritte zwischen zwei Prüfsummen (eine Sekunde)
  var PRUEF_MERKEN = 8; // so viele Prüfpunkte bleiben zum Vergleichen liegen
  var VORLAUF = 48; // so viele Schritte darf ein Rechner der Gegenseite vorauslaufen

  function neu(initial, role, Kern, Gleichschritt) {
    const recent = [],
      local = new Map(),
      other = new Map(),
      snapshots = new Map(),
      guesses = new Map(),
      eigeneSummen = new Map(), // Schritt -> Prüfsumme des bestätigten Zustands vor diesem Schritt
      fremdeSummen = new Map();
    let acknowledged = 0,
      frame = 0,
      received = 0,
      committed = 0,
      state = initial,
      lastMove = Gleichschritt.NEUTRAL,
      letzteSumme = null, // [schritt, summe] der jüngsten eigenen Prüfsumme
      verglichenBis = 0,
      geprueft = 0, // so viele Prüfpunkte waren auf beiden Rechnern gleich
      abweichung = null; // { schritt, eigene, fremde }, sobald die Spiele auseinanderlaufen
    function apply(i, remote) {
      snapshots.set(i, state);
      guesses.set(i, remote);
      const pair = [local.get(i), remote];
      if (role) pair.reverse();
      state = Kern.tick(state, pair.map(Gleichschritt.dekodiere));
    }
    function kuerze(map) {
      for (const n of map.keys()) {
        if (map.size <= PRUEF_MERKEN) break;
        map.delete(n);
      }
    }
    function vergleiche(n) {
      if (abweichung || n <= verglichenBis || !eigeneSummen.has(n) || !fremdeSummen.has(n)) return;
      verglichenBis = n; // jeder Prüfpunkt zählt einmal (die Gegenseite schickt ihre jüngste Summe mit jedem Paket erneut)
      if (eigeneSummen.get(n) === fremdeSummen.get(n)) geprueft++;
      else abweichung = { schritt: n, eigene: eigeneSummen.get(n), fremde: fremdeSummen.get(n) };
    }
    function confirm() {
      while (committed < Math.min(frame, received)) {
        local.delete(committed);
        other.delete(committed);
        guesses.delete(committed);
        snapshots.delete(committed++);
        if (committed % PRUEF_ABSTAND === 0) {
          // Alle Eingaben vor diesem Schritt sind von beiden bekannt: Dieser Zustand muss auf beiden Rechnern gleich sein.
          letzteSumme = [committed, Gleichschritt.pruefsumme(snapshots.get(committed) || state)];
          eigeneSummen.set(committed, letzteSumme[1]);
          kuerze(eigeneSummen);
          vergleiche(committed);
        }
      }
    }
    function predict() {
      if (frame - received >= 16) return Gleichschritt.NEUTRAL;
      // Einmalige Eingaben (Bestätigen, Fähigkeit, Rolle, Notfallknopf) nie in den nächsten Schritt übernehmen.
      return [lastMove[0] & ~(64 | 256 | 512 | 1024), 0, lastMove[2], lastMove[3]];
    }
    const ganz = (v, bis) => Number.isInteger(v) && v >= 0 && v <= bis;
    return {
      get state() {
        return state;
      },
      get gap() {
        return received - frame;
      },
      get stable() {
        return snapshots.get(committed) || state;
      },
      get frame() {
        return frame;
      },
      get abweichung() {
        return abweichung;
      },
      get geprueft() {
        return geprueft;
      },
      packet() {
        // Alle unbestätigten Eingaben und zwei Schritte Überlappung senden, dazu die jüngste Prüfsumme.
        const base = frame - recent.length,
          from = Math.max(base, acknowledged - 2);
        const p = { from, ack: received, moves: recent.slice(from - base) };
        if (letzteSumme) p.sum = letzteSumme.slice();
        return p;
      },
      advance(read) {
        if (abweichung || frame - received >= VORLAUF) return false;
        const e = read(state);
        const move = Gleichschritt.kodiere(e.werfen || e.schlagen || e.aktiv ? e : { ...e, ziel: null });
        local.set(frame, move);
        recent.push(move);
        if (recent.length > 112) recent.shift();
        apply(frame, other.get(frame) || predict());
        frame++;
        confirm();
        return true;
      },
      // Unverständliche Pakete werden ignoriert (false). Eine Lücke in den Eingaben ist nicht zu heilen: Fehler mit fatal: true.
      receive(paket) {
        const { from, moves, ack, sum } = paket || {};
        if (!ganz(from, 1e9) || !Array.isArray(moves) || moves.length > 128 || !moves.every(Gleichschritt.zugGueltig)) return false;
        if (sum !== undefined && !(Array.isArray(sum) && sum.length === 2 && ganz(sum[0], 1e9) && ganz(sum[1], 4294967295))) return false;
        if (ganz(ack, frame)) acknowledged = Math.max(acknowledged, ack);
        if (from + moves.length > received && !abweichung) {
          if (from > received || from + moves.length > frame + VORLAUF + 4)
            throw Object.assign(new Error("Verbindung unterbrochen."), { fatal: true });
          let rewind = frame;
          for (let i = received; i < from + moves.length; i++) {
            const m = moves[i - from];
            other.set(i, m);
            lastMove = m;
            received = i + 1;
            if (i < frame && m.some((v, j) => guesses.get(i)[j] !== v)) rewind = Math.min(rewind, i);
          }
          if (rewind < frame) {
            state = snapshots.get(rewind);
            for (let i = rewind; i < frame; i++) apply(i, other.get(i) || predict());
          }
          confirm();
        }
        if (sum && sum[0] % PRUEF_ABSTAND === 0 && sum[0] > verglichenBis && !fremdeSummen.has(sum[0]) && (!letzteSumme || sum[0] > letzteSumme[0] - PRUEF_ABSTAND * PRUEF_MERKEN)) {
          fremdeSummen.set(sum[0], sum[1]);
          kuerze(fremdeSummen);
          vergleiche(sum[0]);
        }
        return true;
      },
    };
  }

  return { neu: neu, PRUEF_ABSTAND: PRUEF_ABSTAND, VORLAUF: VORLAUF };
})();

if (typeof module !== "undefined") module.exports = Synchron;
