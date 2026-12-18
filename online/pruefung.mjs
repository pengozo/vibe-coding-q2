import test from "node:test";
import assert from "node:assert/strict";
import { createDB } from "./sqlite.mjs";
import { lobby } from "./lobby.mjs";
import network from "./synchron.js";
import Kern from "../js/kern.js";
import Gleichschritt from "../js/gleichschritt.js";

function setup(t) {
  const DB = createDB();
  t.after(() => DB.close());
  return async (action, data, status = 200) => {
    const request = new Request("http://localhost/api/lobby", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...data, action }),
    });
    const response = await lobby(request, { DB });
    const result = await response.json();
    assert.equal(response.status, status, result.message);
    return result;
  };
}

test("Wenn zwei Figuren gewählt sind, dann startet nur der Host und beide bekommen denselben Seed", async (t) => {
  const send = setup(t);
  const a = await send("create", { skin: 3 });
  assert.match(a.code, /^[A-Z2-9]{6}$/);
  const b = await send("join", { code: a.code, skin: 5 });
  assert.deepEqual([b.first, b.second, b.seed, b.role], [3, 5, a.seed, 1]);
  assert.ok(!JSON.stringify(b).includes(a.token));
  await send("join", { code: a.code, skin: 2 }, 409);
  await send("start", b, 403);
  await send("start", a);
  const packet = { from: 0, ack: 0, moves: [Gleichschritt.kodiere({ aktiv: true, ziel: { x: 2, y: 1 } })] };
  await send("sync", { ...a, packet });
  const update = await send("sync", b);
  assert.equal(update.started, 1);
  assert.deepEqual(JSON.parse(update.peer), packet);
  assert.ok(!JSON.stringify(update).includes(a.token));
  await send("leave", b);
  await send("sync", a, 410);
});

test("Wenn ein Gast vor dem Start geht, dann wird nur sein Platz frei", async (t) => {
  const send = setup(t);
  const host = await send("create", { skin: 2 });
  const guest = await send("join", { code: host.code, skin: 1 });
  await send("leave", guest);
  assert.equal((await send("sync", host)).second, null);
  await send("join", { code: host.code, skin: 4 });
  await send("sync", guest, 410);
  assert.equal((await send("sync", host)).second, 4);
});

test("Wenn Eingaben ungültig sind, dann weist die Lobby sie zurück", async (t) => {
  const send = setup(t);
  await send("create", { skin: 0 }, 400);
  const a = await send("create", { skin: 1 });
  await send("join", { code: a.code, skin: 2 });
  await send("start", a);
  for (const packet of [
    { from: -1, moves: [] },
    { from: 0, moves: [[512, 0, 0, 0]] },
    { from: 0, moves: [], signal: "abc" },
    { from: 0, moves: [], ack: -1 },
  ]) {
    await send("sync", { ...a, packet }, 400);
  }
});

test("Wenn beide ihre Fähigkeit nutzen, dann stimmen Ziel, Ladung und Auslösezeitpunkt überein", () => {
  const start = Kern.neuesSpiel(114, { phase: "spiel", spielerAnzahl: 2 });
  start.spieler.forEach(s => Object.assign(s, { aktiv: "overheadprojektor", ladung: 3 }));
  const inputs = start.spieler.map((s, i) => ({ aktiv: true, ziel: { x: s.x, y: s.y + (i ? 1 : -1) } }));
  const sims = [0, 1].map(role => network(start, role, Kern, Gleichschritt));
  sims.forEach((sim, i) => sim.advance(() => inputs[i]));
  sims.forEach((sim, i) => sim.receive(sims[1-i].packet()));
  const expected = Kern.tick(start, inputs);
  assert.deepEqual(expected.spieler.map(s => s.ladung), [0, 0]);
  sims.forEach(sim => {
    assert.deepEqual(sim.stable, expected);
    sim.advance(() => ({}));
    assert.deepEqual(sim.state, Kern.tick(expected, [{}, {}]));
  });
});

test("Wenn die Verbindung abreißt, dann endet der Vorlauf nach 48 Schritten", () => {
  const sim = network(Kern.neuesSpiel(7, { phase: "spiel", spielerAnzahl: 2 }), 0, Kern, Gleichschritt);
  for (let n = 0; n < 48; n++)
    assert.equal(
      sim.advance(() => ({})),
      true,
    );
  assert.equal(
    sim.advance(() => ({})),
    false,
  );
  sim.receive({ from: 0, moves: [Gleichschritt.NEUTRAL] });
  assert.equal(
    sim.advance(() => ({})),
    true,
  );
});

test("Wenn Pakete verspätet, doppelt und in anderer Reihenfolge eintreffen, dann bleibt der Spielstand gleich", () => {
  let expected = Kern.neuesSpiel(114, { phase: "spiel", aussehen: [3, 5], spielerAnzahl: 2 });
  const a = network(expected, 0, Kern, Gleichschritt);
  const b = network(expected, 1, Kern, Gleichschritt);
  let old = a.packet();
  for (let n = 0; n < 360; n++) {
    const left = { rechts: n % 60 < 30, links: n % 60 >= 30, werfen: n % 5 === 0, ziel: { x: 4, y: 3 } };
    const right = { unten: n % 50 < 25, oben: n % 50 >= 25, schlagen: n % 11 === 0, ziel: { x: 6, y: 7 } };
    expected = Kern.tick(expected, [left, right]);
    assert.ok(a.advance(() => left));
    assert.ok(b.advance(() => right));
    if (n % 9 === 0) a.receive(b.packet());
    if (n % 13 === 0) {
      const current = a.packet();
      b.receive(current);
      b.receive(old);
      b.receive(current);
      old = current;
    }
  }
  a.receive(b.packet());
  b.receive(a.packet());
  assert.deepEqual(a.stable, expected);
  assert.deepEqual(b.stable, expected);
  // Erst die Antwort auf das letzte Paket bestätigt auch dessen Eingaben.
  a.receive(b.packet());
  assert.equal(a.packet().moves.length, 2);
  assert.equal(b.packet().moves.length, 2);
});
