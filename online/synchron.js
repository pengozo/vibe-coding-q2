// Synchron: der eine Netzcode-Weg des Online-Koops (#19, #21, #98). Rein: ohne Netz, ohne Uhr, ohne DOM.
// Zwei bis vier Rechner rechnen den Kern selbst und tauschen nur Eingaben (Format: js/gleichschritt.js). Jeder schickt seine Eingaben an jeden.
// Vorhersage: Bis die Eingabe eines anderen da ist, wird dessen letzte Bewegung fortgesetzt.
// Zurückspulen: Ab der ersten Abweichung werden alle Eingaben in fester Reihenfolge (Platz 0 bis 3) neu durchgespielt. Kommen in einem Bild mehrere Pakete,
// wird nur einmal nachgerechnet: erst, wenn jemand den Zustand braucht (sim.state, sim.advance …).
// Prüfsumme (#21): Alle PRUEF_ABSTAND bestätigten Schritte merkt sich jeder die Prüfsumme des bestätigten Zustands und schickt
// sie mit jedem Paket mit. Weichen die Summen für denselben Schritt ab, steht `abweichung` fest und es läuft kein Schritt mehr.
// Aussteigen (#98): Ist jemand weg, nimmt jeder ab sofort keine Eingaben mehr von ihm an (einfrieren) und meldet der Lobby, wie viele er hat (haben).
// Die Lobby legt den gemeinsamen Schritt fest: die kleinste Zahl. ausstieg(platz, schritt): Ab da bekommt der Kern für diese Figur { ausgestiegen: true }.
// Wer schon weiter bestätigt hatte, geht dafür zurück; darum bleiben die letzten RUECKHALT Schritte liegen (mehr als VORLAUF ist nie nötig, siehe ADR 0001).
//
// Hülle (online.js):  sim = Synchron.neu(zustand, platz, Kern, Gleichschritt)
//   je Bild: sim.advance(liesEingabe) -> false, wenn gewartet werden muss (die Eingabe wird dann NICHT abgeholt: kein Klick geht verloren)
//   senden:  sim.packet(an)  (ohne an: für alle zusammen)   empfangen: sim.receive(von, paket)   anzeigen: sim.state   speichern: sim.stable   prüfen: sim.abweichung
var Synchron = (function () {
  var PRUEF_ABSTAND = 60; // bestätigte Schritte zwischen zwei Prüfsummen (eine Sekunde)
  var PRUEF_MERKEN = 8; // so viele Prüfpunkte bleiben zum Vergleichen liegen
  var VORLAUF = 48; // so viele Schritte darf ein Rechner dem Langsamsten vorauslaufen
  var RUECKHALT = 64; // so viele bestätigte Schritte bleiben für einen Ausstieg liegen
  var WEG = { ausgestiegen: true };

  function neu(initial, platz, Kern, Gleichschritt) {
    const recent = [],
      local = new Map(),
      snapshots = new Map(), // Schritt -> Zustand davor
      guesses = new Map(), // Schritt -> je Platz der Zug, mit dem gerechnet wurde
      eigeneSummen = new Map(); // Schritt -> Prüfsumme des bestätigten Zustands vor diesem Schritt
    // andere[k]: was von Platz k bekannt ist; am eigenen Platz null
    const andere = initial.spieler.map((_, k) =>
      k === platz ? null : { zuege: new Map(), received: 0, acknowledged: 0, lastMove: Gleichschritt.NEUTRAL, summen: new Map(), verglichenBis: 0, fest: false, schluss: null },
    );
    const mit = (f) => andere.forEach((a, k) => a && f(a, k));
    let frame = 0,
      committed = 0,
      neuAb = Infinity, // ab diesem Schritt muss neu gerechnet werden
      state = initial,
      letzteSumme = null, // [schritt, summe] der jüngsten eigenen Prüfsumme
      geprueft = 0, // so viele Prüfpunkte waren auf allen Rechnern gleich
      abweichung = null; // { schritt, platz, eigene, fremde }, sobald die Spiele auseinanderlaufen
    // So viele Schritte sind von allen bekannt. Ausgestiegene halten niemanden auf; ist niemand mehr da, zählt nur der eigene Stand.
    function bekannt() {
      let n = Infinity;
      mit((a) => { if (a.schluss === null) n = Math.min(n, a.received); });
      return n;
    }
    // Maske der Ausgestiegenen: Prüfsummen sind nur vergleichbar, wenn beide dieselben Ausstiege eingerechnet haben.
    const aus = () => andere.reduce((m, a, k) => (a && a.schluss !== null ? m | (1 << k) : m), 0);
    function zug(a, i) {
      if (a.schluss !== null && i >= a.schluss) return WEG;
      const m = a.zuege.get(i);
      if (m) return m;
      if (i - a.received >= 16) return Gleichschritt.NEUTRAL;
      // Einmalige Eingaben (Bestätigen, Fähigkeit, Rolle, Notfallknopf) nie in den nächsten Schritt übernehmen.
      return [a.lastMove[0] & ~(64 | 256 | 512 | 1024), 0, a.lastMove[2], a.lastMove[3]];
    }
    function apply(i) {
      const zuege = andere.map((a) => (a ? zug(a, i) : local.get(i)));
      snapshots.set(i, state);
      guesses.set(i, zuege);
      state = Kern.tick(state, zuege.map((m) => (m === WEG ? WEG : Gleichschritt.dekodiere(m))));
    }
    // Ausstehendes Nachrechnen erledigen
    function rechne() {
      if (neuAb < frame) {
        state = snapshots.get(neuAb);
        for (let i = neuAb; i < frame; i++) apply(i);
      }
      neuAb = Infinity;
      confirm();
    }
    function kuerze(map) {
      for (const n of map.keys()) {
        if (map.size <= PRUEF_MERKEN) break;
        map.delete(n);
      }
    }
    function vergleiche(n) {
      mit((a, k) => {
        if (abweichung || n <= a.verglichenBis || !eigeneSummen.has(n) || !a.summen.has(n)) return;
        a.verglichenBis = n; // jeder Prüfpunkt zählt je Mitspieler einmal (jeder schickt seine jüngste Summe mit jedem Paket erneut)
        if (eigeneSummen.get(n) === a.summen.get(n)) geprueft++;
        else abweichung = { schritt: n, platz: k, eigene: eigeneSummen.get(n), fremde: a.summen.get(n) };
      });
    }
    function confirm() {
      const bis = Math.min(frame, bekannt());
      while (committed < bis) {
        const alt = committed++ - RUECKHALT;
        local.delete(alt);
        guesses.delete(alt);
        snapshots.delete(alt);
        mit((a) => a.zuege.delete(alt));
        if (committed % PRUEF_ABSTAND === 0) {
          // Alle Eingaben vor diesem Schritt sind bekannt: Dieser Zustand muss auf allen Rechnern gleich sein.
          letzteSumme = [committed, Gleichschritt.pruefsumme(snapshots.get(committed) || state)];
          eigeneSummen.set(committed, letzteSumme[1]);
          kuerze(eigeneSummen);
          vergleiche(committed);
        }
      }
    }
    const ganz = (v, bis) => Number.isInteger(v) && v >= 0 && v <= bis;
    const fatal = (text) => Object.assign(new Error(text), { fatal: true });
    return {
      get state() {
        rechne();
        return state;
      },
      // Schritte, die der Langsamste vor (positiv) oder hinter (negativ) dem eigenen Stand ist
      get gap() {
        const n = bekannt();
        return n === Infinity ? 0 : n - frame;
      },
      get stable() {
        rechne();
        return snapshots.get(committed) || state;
      },
      get frame() {
        return frame;
      },
      get abweichung() {
        rechne();
        return abweichung;
      },
      get geprueft() {
        rechne();
        return geprueft;
      },
      // Plätze, auf deren Eingaben gerade gewartet wird (die am weitesten zurückliegen)
      get wartetAuf() {
        const n = bekannt(), liste = [];
        if (n < frame) mit((a, k) => { if (a.schluss === null && a.received === n) liste.push(k); });
        return liste;
      },
      // Für die Lobby: je eingefrorenem Platz, dessen letzter Schritt noch offen ist, die Zahl der erhaltenen Schritte; undefined, wenn es nichts zu melden gibt
      get haben() {
        const liste = andere.map((a) => (a && a.fest && a.schluss === null ? a.received : null));
        return liste.some((v) => v !== null) ? liste : undefined;
      },
      // Paket mit allen unbestätigten Eingaben und zwei Schritten Überlappung, dazu die jüngste Prüfsumme; an: Platz des Empfängers, ohne Angabe für alle, die noch da sind
      packet(an) {
        const base = frame - recent.length;
        let ack = Infinity;
        mit((a, k) => { if (an === undefined ? !a.fest : k === an) ack = Math.min(ack, a.acknowledged); });
        const from = Math.max(base, Math.min(ack, frame) - 2);
        const p = { from, acks: andere.map((a) => (a ? a.received : 0)), moves: recent.slice(from - base), aus: aus() };
        if (letzteSumme) p.sum = letzteSumme.slice();
        return p;
      },
      advance(read) {
        rechne();
        if (abweichung || frame - bekannt() >= VORLAUF) return false;
        const e = read(state);
        const move = Gleichschritt.kodiere(e.werfen || e.schlagen || e.aktiv ? e : { ...e, ziel: null });
        local.set(frame, move);
        recent.push(move);
        if (recent.length > 112) recent.shift();
        apply(frame);
        frame++;
        confirm();
        return true;
      },
      // Unverständliche Pakete werden ignoriert (false). Eine Lücke in den Eingaben ist nicht zu heilen: Fehler mit fatal: true.
      receive(von, paket) {
        const a = andere[von];
        const { from, moves, acks, sum } = paket || {};
        if (!a || a.fest || !ganz(from, 1e9) || !Array.isArray(moves) || moves.length > 128 || !moves.every(Gleichschritt.zugGueltig)) return false;
        if (sum !== undefined && !(Array.isArray(sum) && sum.length === 2 && ganz(sum[0], 1e9) && ganz(sum[1], 4294967295))) return false;
        if (Array.isArray(acks) && ganz(acks[platz], frame)) a.acknowledged = Math.max(a.acknowledged, acks[platz]);
        if (from + moves.length > a.received && !abweichung) {
          if (from > a.received || from + moves.length > frame + VORLAUF + 4) throw fatal("Verbindung unterbrochen.");
          for (let i = a.received; i < from + moves.length; i++) {
            const m = moves[i - from];
            a.zuege.set(i, m);
            a.lastMove = m;
            a.received = i + 1;
            if (i < frame && m.some((v, j) => guesses.get(i)[von][j] !== v)) neuAb = Math.min(neuAb, i);
          }
        }
        if (sum && paket.aus === aus() && sum[0] % PRUEF_ABSTAND === 0 && sum[0] > a.verglichenBis && !a.summen.has(sum[0]) && (!letzteSumme || sum[0] > letzteSumme[0] - PRUEF_ABSTAND * PRUEF_MERKEN)) {
          a.summen.set(sum[0], sum[1]);
          kuerze(a.summen);
          rechne();
          vergleiche(sum[0]);
        }
        return true;
      },
      // Diese Person ist weg: ab sofort keine Eingaben mehr annehmen (sonst stimmte die gemeldete Zahl nicht mehr).
      einfrieren(von) {
        if (andere[von]) andere[von].fest = true;
      },
      // Der gemeinsame Schritt steht fest: Ab `schritt` ist die Figur aus dem Spiel.
      ausstieg(von, schritt) {
        const a = andere[von];
        if (!a || a.schluss !== null) return;
        rechne(); // mit dem alten Stand abschließen
        if (schritt > a.received || schritt < committed - RUECKHALT) throw fatal("Die Verbindung zu den anderen ist abgerissen.");
        a.fest = true;
        a.schluss = schritt;
        if (schritt >= frame) return;
        neuAb = schritt;
        if (committed <= schritt) return;
        // Schon weiter bestätigt: zurück. Prüfsummen danach gelten nicht mehr (die der anderen kommen neu, sobald sie den Ausstieg auch eingerechnet haben).
        committed = schritt;
        for (const n of eigeneSummen.keys()) if (n > schritt) eigeneSummen.delete(n);
        letzteSumme = eigeneSummen.size > 0 ? [...eigeneSummen].pop() : null;
        mit((b) => {
          for (const n of b.summen.keys()) if (n > schritt) b.summen.delete(n);
          b.verglichenBis = Math.min(b.verglichenBis, schritt);
        });
      },
    };
  }

  return { neu: neu, PRUEF_ABSTAND: PRUEF_ABSTAND, VORLAUF: VORLAUF };
})();

if (typeof module !== "undefined") module.exports = Synchron;
