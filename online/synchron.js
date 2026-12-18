// Bis die Gegenseite antwortet, wird ihre letzte Bewegung fortgesetzt.
// Ab der ersten Abweichung beide Eingaben in fester Reihenfolge neu durchspielen.
function network(initial, role, Kern, Gleichschritt) {
  const recent = [],
    local = new Map(),
    other = new Map(),
    snapshots = new Map(),
    guesses = new Map();
  let acknowledged = 0,
    frame = 0,
    received = 0,
    committed = 0,
    state = initial,
    lastMove = Gleichschritt.NEUTRAL;
  function apply(i, remote) {
    snapshots.set(i, state);
    guesses.set(i, remote);
    const pair = [local.get(i), remote];
    if (role) pair.reverse();
    state = Kern.tick(state, pair.map(Gleichschritt.dekodiere));
  }
  function confirm() {
    while (committed < Math.min(frame, received)) {
      local.delete(committed);
      other.delete(committed);
      guesses.delete(committed);
      snapshots.delete(committed++);
    }
  }
  function predict() {
    if (frame - received >= 16) return Gleichschritt.NEUTRAL;
    // Einmalige Eingaben (Bestätigen, Fähigkeit) nie in den nächsten Schritt übernehmen.
    return [lastMove[0] & ~(64 | 256), 0, lastMove[2], lastMove[3]];
  }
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
    packet() {
      // Alle unbestätigten Eingaben und zwei Schritte Überlappung senden.
      const base = frame - recent.length,
        from = Math.max(base, acknowledged - 2);
      return { from, ack: received, moves: recent.slice(from - base) };
    },
    advance(read) {
      if (frame - received >= 48) return false;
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
    receive({ from, moves, ack }) {
      if (!Number.isSafeInteger(from) || from < 0) return;
      if (Number.isSafeInteger(ack) && ack <= frame) acknowledged = Math.max(acknowledged, ack);
      if (from + moves.length <= received) return;
      if (from > received || from + moves.length > frame + 52)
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
    },
  };
}

if (typeof module !== "undefined") module.exports = network;
