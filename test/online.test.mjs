// Online-Koop (#19, #21): Lobby (Plätze, Start, Absicherung), Ablauf mit Vorhersage und Zurückspulen (online/synchron.js), Prüfsummen, Paket.
// Lobby, Zurückspulen und die ersten sechs Tests stammen aus PR #51; Obergrenze, Rate-Limit, SDP-Prüfung und Prüfsummen sind ergänzt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createDB } from "../online/sqlite.mjs";
import { lobby, signalGueltig, freiGueltig, GRENZEN, PLAETZE } from "../online/lobby.mjs";
import { erstelleServer } from "../online/server.mjs";
import { baue, dist, SKRIPTE, spielJs, baueEinzeldatei, baueVerweis, kennungen, LOBBY_PLATTFORM } from "../online/build.mjs";
import Synchron from "../online/synchron.js";
import Kern from "../js/kern.js";
import Gleichschritt from "../js/gleichschritt.js";

const WURZEL = new URL("../", import.meta.url);
let nummer = 0;
// Jeder Test bekommt eine eigene Datenbank, eine eigene Quelle (Rate-Limit) und eine Uhr, die er selbst stellt.
function setup(t, grenzen) {
  const DB = createDB();
  t.after(() => DB.close());
  const uhr = { jetzt: 1_000_000_000 + nummer * 10_000_000 };
  const eigeneQuelle = "test-" + ++nummer;
  const send = async (action, data, status = 200, quelle = eigeneQuelle) => {
    const request = new Request("http://localhost/api/lobby", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...(action === "create" || action === "join" ? { plaetze: 4 } : {}), ...data, action }),
    });
    const response = await lobby(request, { DB, GRENZEN: grenzen, jetzt: () => uhr.jetzt }, quelle);
    const result = await response.json();
    assert.equal(response.status, status, result.message);
    return result;
  };
  send.uhr = uhr;
  send.DB = DB;
  return send;
}
const VER = "0A1B2C3D";
// Eine Lobby mit n Personen (Platz 0 ist der Host), auf Wunsch gestartet
async function gruppe(send, n, gestartet = true) {
  const leute = [await send("create", { skin: 1, ver: VER, frei: [] })];
  for (let k = 1; k < n; k++) leute.push(await send("join", { code: leute[0].code, skin: k + 1, ver: VER, frei: [] }));
  if (gestartet) await send("start", leute[0]);
  return leute;
}
const paket = (bis, rest) => ({ from: 0, moves: Array(bis).fill(Gleichschritt.NEUTRAL), ...rest });
const figuren = (r) => r.spieler.map((s) => s.figur);
const raeume = (send) => send.DB.prepare("SELECT COUNT(*) AS n FROM rooms").bind().first().n;

// So sieht die Aushandlung eines Datenkanals in Firefox aus (Adressen aus dem Dokumentationsbereich).
const SDP = [
  "v=0", "o=mozilla...THIS_IS_SDPARTA-99.0 4294967295 0 IN IP4 0.0.0.0", "s=-", "t=0 0",
  "a=fingerprint:sha-256 " + Array(32).fill("AB").join(":"), "a=group:BUNDLE 0", "a=ice-options:trickle", "a=msid-semantic:WMS *",
  "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0",
  "a=candidate:0 1 UDP 2122252543 192.0.2.17 50000 typ host", "a=candidate:1 1 UDP 2122252543 0a1b2c3d-0000-4000-8000-000000000000.local 50001 typ host",
  "a=sendrecv", "a=end-of-candidates", "a=ice-pwd:0123456789abcdef0123456789abcdef", "a=ice-ufrag:abcd1234", "a=mid:0", "a=setup:actpass",
  "a=sctp-port:5000", "a=max-message-size:1073741823", "",
].join("\r\n");

// ===== Lobby: Plätze und Start (aus PR #51) =====

test("Wenn zwei Figuren gewählt sind, dann startet nur der Host und beide bekommen denselben Seed", async (t) => {
  const send = setup(t);
  const a = await send("create", { skin: 3 });
  assert.match(a.code, /^[A-Z2-9]{6}$/);
  assert.match((await send("start", a, 409)).message, /noch niemand/);
  const b = await send("join", { code: a.code, skin: 5 });
  assert.deepEqual([figuren(b), b.seed, b.role], [[3, 5], a.seed, 1]);
  assert.ok(!JSON.stringify(b).includes(a.token));
  await send("start", b, 403);
  await send("start", a);
  const packet = { from: 0, acks: [0, 0], moves: [Gleichschritt.kodiere({ aktiv: true, ziel: { x: 2, y: 1 } })] };
  await send("sync", { ...a, packet });
  const update = await send("sync", b);
  assert.equal(update.started, 1);
  assert.deepEqual(JSON.parse(update.pakete[0]), packet);
  assert.equal(update.pakete[1], null, "das eigene Paket kommt nicht zurück");
  assert.ok(!JSON.stringify(update).includes(a.token));
});

test("Wenn vier Personen in der Lobby sind, dann sieht jede alle vier Figuren; für eine fünfte ist sie voll", async (t) => {
  const send = setup(t);
  const leute = await gruppe(send, 4, false);
  assert.equal(PLAETZE, Kern.KOOP.maxFiguren);
  for (const [k, p] of leute.entries()) {
    const r = await send("sync", p);
    assert.deepEqual([r.role, figuren(r)], [k, [1, 2, 3, 4]]);
    leute.forEach((q) => assert.ok(!JSON.stringify(r).includes(q.token), "kein Geheimnis in der Antwort"));
  }
  assert.match((await send("join", { code: leute[0].code, skin: 5, ver: VER }, 409)).message, /voll/);
  await send("start", leute[0]);
  for (const p of leute) assert.equal((await send("sync", p)).started, 1);
});

test("Wenn das Spiel schon läuft oder es die Lobby nicht gibt, dann sagt die Meldung das beim Beitreten", async (t) => {
  const send = setup(t);
  const [host] = await gruppe(send, 3);
  assert.match((await send("join", { code: host.code, skin: 5, ver: VER }, 409)).message, /läuft schon/);
  assert.match((await send("join", { code: "ZZZZZZ", skin: 5, ver: VER }, 409)).message, /nicht gefunden/);
});

test("Wenn ein Gast vor dem Start geht, dann wird nur sein Platz frei und die anderen rücken auf", async (t) => {
  const send = setup(t);
  const [host, b, c] = await gruppe(send, 3, false);
  await send("leave", b);
  assert.deepEqual(figuren(await send("sync", host)), [1, 3]);
  assert.equal((await send("sync", c)).role, 1, "Platznummer = Stelle in der Liste");
  await send("sync", b, 410);
  const neu = await send("join", { code: host.code, skin: 6, ver: VER });
  assert.deepEqual([neu.role, figuren(neu)], [1, [1, 6, 3]], "der freie Platz wird wieder besetzt");
  await send("start", host);
  assert.deepEqual([(await send("sync", neu)).role, (await send("sync", c)).role], [1, 2]);
});

test("Wenn der Host vor dem Start geht oder verstummt, dann ist die Lobby für alle zu", async (t) => {
  const send = setup(t);
  const [host, b] = await gruppe(send, 3, false);
  await send("leave", host);
  await send("sync", b, 410);
  assert.equal(raeume(send), 0);
  const [host2, c] = await gruppe(send, 2, false);
  send.uhr.jetzt += 30_000;
  await send("sync", c);
  send.uhr.jetzt += 6_000; // der Host hat sich 36 s nicht gemeldet
  await send("sync", c, 410);
  await send("sync", host2, 410);
});

test("Wenn ein Gast vor dem Start verstummt, dann wird sein Platz nach 35 Sekunden frei", async (t) => {
  const send = setup(t);
  const [host, , c] = await gruppe(send, 3, false);
  send.uhr.jetzt += 30_000;
  await send("sync", host);
  await send("sync", c);
  send.uhr.jetzt += 6_000;
  assert.deepEqual(figuren(await send("sync", host)), [1, 3]);
});

test("Wenn eine Seite von vor den vier Plätzen anfragt, dann soll sie neu laden", async (t) => {
  const send = setup(t);
  assert.match((await send("create", { skin: 1, plaetze: undefined }, 409)).message, /neu laden/);
  const a = await send("create", { skin: 1 });
  assert.match((await send("join", { code: a.code, skin: 1, plaetze: 2 }, 409)).message, /neu laden/);
});

// ===== Lobby: Aussteigen im laufenden Spiel (#98) =====

test("Wenn jemand das laufende Spiel verlässt, dann legt die Lobby den gemeinsamen letzten Schritt fest: so viele Schritte, wie alle übrigen haben", async (t) => {
  const send = setup(t);
  const [a, b, c, d] = await gruppe(send, 4);
  await send("leave", b);
  let r = await send("sync", { ...a, packet: paket(1) });
  assert.deepEqual(r.spieler.map((s) => [s.weg, s.schluss]), [[0, null], [1, null], [0, null], [0, null]]);
  await send("sync", { ...a, packet: paket(1), haben: [null, 130, null, null] });
  r = await send("sync", { ...c, packet: paket(1), haben: [null, 127, null, null] });
  assert.equal(r.spieler[1].schluss, null, "Person 4 fehlt noch");
  r = await send("sync", { ...d, packet: paket(1), haben: [null, 129, null, null] });
  assert.equal(r.spieler[1].schluss, 127);
  await send("sync", { ...a, packet: paket(1), haben: [null, 5, null, null] });
  for (const p of [a, c, d]) assert.equal((await send("sync", { ...p, packet: paket(1) })).spieler[1].schluss, 127, "steht fest");
  assert.equal((await send("sync", { ...b, packet: paket(1) }, 410)).weg, true);
});

test("Wenn eine Seite sich beim Schließen als text/plain abmeldet (ohne CORS-Vorabfrage), dann zählt es; andere Aktionen brauchen JSON (#98)", async (t) => {
  const send = setup(t);
  const [a, b] = await gruppe(send, 2);
  const roh = (action) => lobby(new Request("http://localhost/api/lobby", { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ action, code: b.code, token: b.token }) }), { DB: send.DB, jetzt: () => send.uhr.jetzt }, "roh");
  assert.equal((await roh("sync")).status, 400);
  assert.equal((await roh("leave")).status, 200);
  assert.equal((await send("sync", a)).spieler[1].weg, 1);
});

test("Wenn der Host das laufende Spiel verlässt, dann bleibt der Raum für die anderen; geht die letzte Person, verschwindet er", async (t) => {
  const send = setup(t);
  const [a, b, c] = await gruppe(send, 3);
  await send("leave", a);
  assert.equal((await send("sync", { ...b, packet: paket(1) })).spieler[0].weg, 1);
  await send("leave", b);
  const r = await send("sync", { ...c, packet: paket(1), haben: [40, 41, null] });
  assert.deepEqual(r.spieler.map((s) => s.schluss), [40, 41, null], "die letzte Person entscheidet allein");
  await send("leave", c);
  assert.equal(raeume(send), 0);
});

test("Wenn sich jemand im Spiel 15 Sekunden nicht meldet, dann gilt er als weg; war die Lobby für alle weg, fällt niemand heraus", async (t) => {
  const send = setup(t);
  const [a, b, c] = await gruppe(send, 3);
  const beide = async (ms, wer) => { send.uhr.jetzt += ms; let r; for (const p of wer) r = await send("sync", { ...p, packet: paket(1) }); return r; };
  for (let k = 0; k < 7; k++) assert.equal((await beide(2_000, [a, b])).spieler[2].weg, 0);
  assert.equal((await beide(2_000, [a, b])).spieler[2].weg, 1, "nach 16 s");
  await send("sync", { ...c, packet: paket(1) }, 410);
  // Störung: 20 s lang erreicht niemand die Lobby
  assert.deepEqual((await beide(20_000, [a])).spieler.map((s) => s.weg), [0, 0, 1]);
  assert.deepEqual((await beide(2_000, [a, b])).spieler.map((s) => s.weg), [0, 0, 1]);
});

test("Wenn die anderen auf jemanden warten, dessen Eingaben stillstehen, dann gilt er als weg; wer weiterspielt, fliegt durch eine Klage nicht heraus", async (t) => {
  const send = setup(t);
  const [a, b, c] = await gruppe(send, 3);
  for (let n = 1; n <= 5; n++) { // Person 3 meldet sich, spielt aber nicht (Fenster im Hintergrund)
    send.uhr.jetzt += 2_000;
    await send("sync", { ...b, packet: paket(n) });
    await send("sync", { ...c, packet: paket(1) });
    const r = await send("sync", { ...a, packet: paket(n), klage: n < 5 ? 0 : 0b110 });
    assert.deepEqual(r.spieler.map((s) => s.weg), [0, 0, n < 5 ? 0 : 1]);
  }
});

test("Wenn Angaben zum Aussteigen ungültig sind, dann weist die Lobby sie zurück", async (t) => {
  const send = setup(t);
  const [a] = await gruppe(send, 2);
  for (const haben of ["x", [-1], [1.5], [0, 0, 0, 0, 0], 5]) await send("sync", { ...a, haben }, 400);
  for (const klage of [-1, 16, "1", [1]]) await send("sync", { ...a, klage }, 400);
});

test("Wenn Eingaben ungültig sind, dann weist die Lobby sie zurück", async (t) => {
  const send = setup(t);
  await send("create", { skin: 0 }, 400);
  await send("create", { skin: Kern.CHARAKTERE.length + 1 }, 400);
  const a = await send("create", { skin: 1 });
  await send("join", { code: a.code, skin: 2 });
  await send("start", a);
  for (const packet of [
    { from: -1, moves: [] },
    { from: 0, moves: [[2048, 0, 0, 0]] },
    { from: 0, moves: [[0, 0, 32768, 0]] },
    { from: 0, moves: [], signale: ["abc"] },
    { from: 0, moves: [], signale: SDP },
    { from: 0, moves: [], signale: [null, null, null, null, null] },
    { from: 0, moves: [], acks: [-1] },
    { from: 0, moves: [], acks: 3 },
    { from: 0, moves: [], acks: [0, 0, 0, 0, 0] },
    { from: 0, moves: [], aus: 16 },
    { from: 0, moves: [], sum: [60] },
    { from: 0, moves: [], sum: [60, -1] },
    { from: 0, moves: [], sum: [60, 4294967296] },
    "text",
  ]) {
    await send("sync", { ...a, packet }, 400);
  }
});

test("Wenn die Lobby eine Figur annimmt, dann ist es eine der Figuren aus dem Kern (kein zweiter Datensatz)", async (t) => {
  const send = setup(t);
  for (let figur = 1; figur <= Kern.CHARAKTERE.length; figur++) assert.deepEqual(figuren(await send("create", { skin: figur })), [figur]);
});

// ===== Lobby: Absicherung =====

test("Wenn schon so viele Räume offen sind wie erlaubt, dann lehnt die Lobby einen weiteren ab; laufen sie ab, geht es wieder", async (t) => {
  const send = setup(t, { raeume: 3 });
  for (let n = 0; n < 3; n++) await send("create", { skin: 1 });
  const voll = await send("create", { skin: 1 }, 503);
  assert.match(voll.message, /zu viele Lobbys/);
  assert.equal(raeume(send), 3);
  send.uhr.jetzt += 36_000; // 35 s ohne Lebenszeichen: die Räume sind abgelaufen
  await send("create", { skin: 1 });
  assert.equal(raeume(send), 1, "die alten Räume sind gelöscht");
});

test("Wenn die Obergrenze nicht eigens gesetzt ist, dann gilt eine feste Zahl offener Räume", () => {
  assert.ok(GRENZEN.raeume >= 20 && GRENZEN.raeume <= 1000, "genug für eine Klasse, aber begrenzt: " + GRENZEN.raeume);
});

test("Wenn eine Quelle zu oft in einer Minute eine Lobby erstellt, dann wird sie gebremst; andere Quellen nicht, und nach einer Minute geht es wieder", async (t) => {
  const send = setup(t, { erstellenJeMinute: 2 });
  await send("create", { skin: 1 });
  await send("create", { skin: 1 });
  assert.match((await send("create", { skin: 1 }, 429)).message, /Zu viele Anfragen/);
  await send("create", { skin: 1 }, 200, "andere-quelle-" + nummer);
  send.uhr.jetzt += 61_000;
  await send("create", { skin: 1 });
});

test("Wenn eine Quelle zu oft beitreten will (Codes raten), dann wird sie gebremst", async (t) => {
  const send = setup(t, { beitretenJeMinute: 3 });
  for (let n = 0; n < 3; n++) await send("join", { code: "AAAAAA", skin: 1 }, 409);
  await send("join", { code: "AAAAAA", skin: 1 }, 429);
});

test("Wenn eine Quelle die Lobby mit Anfragen flutet, dann wird sie für den Rest des Zeitfensters gebremst", async (t) => {
  const send = setup(t, { anfragenJe10s: 5 });
  const a = await send("create", { skin: 1 });
  for (let n = 0; n < 4; n++) await send("sync", a);
  await send("sync", a, 429);
  send.uhr.jetzt += 10_000;
  await send("sync", a);
});

test("Wenn eine ganze Klasse (acht Gruppen zu viert) hinter einer Adresse eine Minute nur über die Lobby spielt, dann bremst das Rate-Limit niemanden (#98)", async (t) => {
  const send = setup(t);
  const leute = [];
  for (let g = 0; g < 8; g++) leute.push(...(await gruppe(send, 4)));
  // Ersatzweg: eine Anfrage je Person und Runde, die nächste frühestens nach 78 ms; die Zahl der Mitspieler ändert daran nichts
  let anfragen = 0;
  for (let ms = 0; ms < 12_000; ms += 78) { // mehr als ein Zeitfenster
    send.uhr.jetzt += 78;
    for (const p of leute) { await send("sync", { ...p, packet: { from: 0, moves: [] } }); anfragen++; }
  }
  const je10s = (anfragen / 12_000) * 10_000;
  assert.ok(je10s > 4000 && je10s * 1.4 < GRENZEN.anfragenJe10s, "Luft nach oben: " + Math.round(je10s) + " von " + GRENZEN.anfragenJe10s);
  assert.ok(GRENZEN.erstellenJeMinute >= 3 * 8 && GRENZEN.beitretenJeMinute >= 3 * 24, "auch drei Versuche je Gruppe in einer Minute gehen");
});

test("Wenn nur noch Lebenszeichen kommen (kein Erstellen), dann werden abgelaufene Räume trotzdem entfernt", async (t) => {
  const send = setup(t);
  const alt = await send("create", { skin: 1 });
  send.uhr.jetzt += 20_000;
  const neu = await send("create", { skin: 2 });
  send.uhr.jetzt += 20_000; // alt: 40 s ohne Kontakt, neu: 20 s
  assert.equal(raeume(send), 2);
  await send("sync", neu);
  assert.equal(raeume(send), 1, "der abgelaufene Raum ist beim sync entfernt worden");
  await send("sync", alt, 410);
});

test("Wenn die Verbindungsaushandlung eines Datenkanals kommt, dann nimmt die Lobby sie an und reicht sie weiter", async (t) => {
  assert.equal(signalGueltig(SDP), true);
  const send = setup(t);
  const a = await send("create", { skin: 1 });
  const b = await send("join", { code: a.code, skin: 2 });
  await send("start", a);
  await send("sync", { ...a, packet: { from: 0, moves: [], signale: [null, SDP], sum: [60, 4294967295] } });
  const beimGast = JSON.parse((await send("sync", b)).pakete[0]);
  assert.deepEqual(beimGast.signale, [null, SDP]);
  assert.deepEqual(beimGast.sum, [60, 4294967295], "die Prüfsumme kommt beim Mitspieler an");
});

test("Wenn im Feld für die Verbindungsaushandlung etwas anderes steht, dann lehnt die Lobby es ab", () => {
  const zeilen = SDP.split("\r\n");
  const mit = (f) => f(zeilen.slice()).join("\r\n");
  const faelle = {
    "freier Text hinter v=0": "v=0 beliebiger Text " + "z".repeat(500),
    "freier Text als Zeile": mit((z) => (z.splice(3, 0, "Hallo, das ist ein Chat"), z)),
    "Zeile mit Steuerzeichen": mit((z) => (z.splice(3, 0, "a=x\u0000y"), z)),
    "Zeile mit Umlaut": mit((z) => (z.splice(3, 0, "a=größe"), z)),
    "überlange Zeile": mit((z) => (z.splice(3, 0, "a=" + "x".repeat(301)), z)),
    "zu viele Zeilen": mit((z) => z.concat(Array(100).fill("a=sendrecv"))),
    "zu lang": mit((z) => z.concat(Array(40).fill("a=" + "x".repeat(200)))),
    "Ton": mit((z) => z.concat(["m=audio 9 UDP/TLS/RTP/SAVPF 109"])),
    "Bild statt Datenkanal": SDP.replace("m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "m=video 9 UDP/TLS/RTP/SAVPF 120"),
    "kein Medienabschnitt": mit((z) => z.filter((x) => !x.startsWith("m="))),
    "beginnt nicht mit v=0": SDP.replace("v=0", "v=1"),
    "unbekannte Zeilenart": mit((z) => (z.splice(3, 0, "x=1"), z)),
    "kein Text": 12345,
    "leer": "",
  };
  for (const [name, signal] of Object.entries(faelle)) assert.equal(signalGueltig(signal), false, name);
});

// ===== Spielversion und Freischaltungen beim Verbinden (#19) =====

test("Wenn alle dieselbe Spielversion haben, dann sieht jede Seite Version und Freischaltungen der anderen und der Start geht", async (t) => {
  const send = setup(t);
  const a = await send("create", { skin: 1, ver: VER, frei: ["zirkel", "pausenbrot"] });
  await send("join", { code: a.code, skin: 2, ver: VER, frei: ["taschenrechner"] });
  const c = await send("join", { code: a.code, skin: 2, ver: VER, frei: [] });
  const soll = [[VER, "zirkel,pausenbrot"], [VER, "taschenrechner"], [VER, ""]];
  assert.deepEqual(c.spieler.map((s) => [s.ver, s.frei]), soll);
  const start = await send("start", a);
  assert.deepEqual(start.spieler.map((s) => [s.ver, s.frei]), soll);
  assert.deepEqual((await send("sync", c)).spieler.map((s) => [s.ver, s.frei]), soll, "auch die Gäste lesen sie beim Start");
  assert.ok(!JSON.stringify(start).includes(a.token));
});

test("Wenn der Host den Easy Mode wählt, dann sehen alle Gäste ihn beim Beitreten und Start; ein Gast kann ihn nicht ändern (#83)", async (t) => {
  const send = setup(t);
  const a = await send("create", { skin: 1, ver: VER, frei: [], easy: true });
  assert.equal(a.easy, 1);
  const b = await send("join", { code: a.code, skin: 2, ver: VER, frei: [], easy: false });
  const c = await send("join", { code: a.code, skin: 2, ver: VER, frei: [], easy: false });
  assert.equal(b.easy, 1, "die Wahl des Gasts zählt nicht");
  assert.equal((await send("start", a)).easy, 1);
  for (const p of [b, c]) assert.equal((await send("sync", p)).easy, 1);
  const normal = await send("create", { skin: 1, ver: VER, frei: [] });
  assert.equal(normal.easy, 0, "ohne Angabe: normal");
  for (const easy of ["ja", 1, null, {}]) await send("create", { skin: 1, ver: VER, frei: [], easy }, 400);
});

test("Wenn beide Rechner mit dem Easy-Mode-Wert der Lobby starten, dann rechnen sie gleich und im Easy Mode (#83)", () => {
  const start = (easy) => Kern.neuesSpiel(4242, { phase: "spiel", figur: [1, 2], spielerAnzahl: 2, freigeschaltet: [], modus: easy === 1 ? "easy" : "normal" });
  const host = start(1), gast = start(1);
  assert.equal(host.modus, "easy");
  let h = host, g = gast;
  for (let k = 0; k < 300; k++) { const e = [{ rechts: k % 50 < 25, werfen: k % 4 === 0 }, { unten: k % 40 < 20 }]; h = Kern.tick(h, e); g = Kern.tick(g, e); }
  assert.equal(JSON.stringify(h), JSON.stringify(g));
  assert.equal(start(0).modus, "normal");
});

test("Wenn eine von vier Spielversionen anders ist, dann startet die Lobby nicht und meldet es klar; nach dem Verlassen dieser Person geht es wieder", async (t) => {
  const send = setup(t);
  const [a, , c] = await gruppe(send, 3, false);
  const d = await send("join", { code: a.code, skin: 2, ver: "FFFFFFFF", frei: [] });
  assert.deepEqual(d.spieler.map((s) => s.ver), [VER, VER, VER, "FFFFFFFF"]);
  assert.match((await send("start", a, 409)).message, /Spielversionen sind verschieden/);
  assert.equal((await send("sync", a)).started, 0);
  await send("leave", d);
  await send("start", a);
  assert.equal((await send("sync", c)).started, 1);
});

test("Wenn eine Seite keine Version meldet (alter Stand), dann zählt das als verschieden, nicht als gleich", async (t) => {
  const send = setup(t);
  const a = await send("create", { skin: 1, ver: "0A1B2C3D" });
  await send("join", { code: a.code, skin: 2 });
  await send("start", a, 409);
  const alt = await send("create", { skin: 1 });
  await send("join", { code: alt.code, skin: 2 });
  await send("start", alt); // alle ohne Angabe: wie bisher
});

test("Wenn Version oder Freischaltungen ungültig oder zu groß sind, dann lehnt die Lobby sie ab", async (t) => {
  const send = setup(t);
  assert.equal(freiGueltig(["zirkel"]), true);
  for (const ver of ["", "abc", "0a1b2c3d", "0A1B2C3DX", 12345678, null])
    await send("create", { skin: 1, ver }, 400);
  for (const frei of ["zirkel", [1], ["a b"], ["zirkel", "zirkel"], ["x".repeat(31)], Array.from({ length: 41 }, (_, i) => "t" + i), [["a"]], { a: 1 }, ["a,b"], ["<script>"]])
    await send("create", { skin: 1, ver: "0A1B2C3D", frei }, 400);
  const a = await send("create", { skin: 1, ver: "0A1B2C3D", frei: Array.from({ length: 40 }, (_, i) => "t" + i) });
  await send("join", { code: a.code, skin: 2, ver: "zzzz", frei: [] }, 400);
  assert.equal(raeume(send), 1);
});

test("Wenn beide Rechner dieselben zwei Listen vereinen, dann kommt dieselbe gültige Liste heraus (Host zuerst, ohne Doppelte und Fremdes)", () => {
  const host = ["zirkel", "unbekannt", "pausenbrot"],
    gast = ["taschenrechner", "zirkel", "x y"];
  const v = Kern.vereinigt(host, gast);
  assert.deepEqual(v, ["zirkel", "pausenbrot", "taschenrechner"]);
  assert.deepEqual(Kern.vereinigt(host, gast), v);
  assert.deepEqual(Kern.vereinigt(null, undefined), []);
  assert.deepEqual(Kern.vereinigt(["zirkel"], "kaputt"), ["zirkel"]);
});

test("Wenn zwei Spieler mit vereinten Freischaltungen spielen, dann kommen beider Gegenstände in den Pool und der Kern rechnet auf beiden Seiten gleich", () => {
  const frei = Kern.vereinigt(["zirkel"], ["taschenrechner"]);
  const start = () => Kern.neuesSpiel(5, { phase: "spiel", figur: [1, 2], spielerAnzahl: 2, freigeschaltet: frei });
  let x = start(), y = start();
  assert.deepEqual(x.freigeschaltet, ["zirkel", "taschenrechner"]);
  for (let n = 0; n < 300; n++) {
    const e = [Gleichschritt.dekodiere(Gleichschritt.kodiere({ rechts: n % 40 < 20 })), Gleichschritt.dekodiere(Gleichschritt.NEUTRAL)];
    x = Kern.tick(x, e);
    y = Kern.tick(y, e);
  }
  assert.equal(Gleichschritt.pruefsumme(x), Gleichschritt.pruefsumme(y));
});

// ===== Lokaler Server =====

test("Wenn der lokale Server läuft, dann beantwortet er die Lobby nur per POST und gibt nichts außerhalb des Pakets heraus", async (t) => {
  const server = erstelleServer({ GRENZEN: { erstellenJeMinute: 2 } });
  await new Promise((fertig) => server.listen(0, "127.0.0.1", fertig));
  t.after(() => new Promise((fertig) => server.close(fertig)));
  assert.equal(server.address().address, "127.0.0.1");
  const basis = "http://127.0.0.1:" + server.address().port;
  const erstelle = () => fetch(basis + "/api/lobby", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "create", skin: 1, plaetze: 4 }) });
  assert.equal((await erstelle()).status, 200);
  assert.equal((await erstelle()).status, 200);
  assert.equal((await erstelle()).status, 429, "das Rate-Limit je Quelle greift auch am Server");
  assert.equal((await fetch(basis + "/api/lobby")).status, 405);
  assert.equal((await fetch(basis + "/api/lobby", { method: "POST", headers: { "content-type": "application/json" }, body: "x".repeat(20000) })).status, 413);
  for (const pfad of ["/server.mjs", "/..%2fserver.mjs", "/grafik/../../lobby.mjs", "/.gitignore", "/schema.sql"]) assert.equal((await fetch(basis + pfad)).status, 404, pfad);
});

// ===== CORS für die Einzeldatei auf der Lernplattform (#84) =====

// Ursprung "null": Sandbox-iframe der Plattform ohne allow-same-origin. Fremde Webseiten bekommen keine Freigabe.
test("Wenn der Sandbox-Rahmen der Plattform (Origin: null) die Lobby fragt, dann gibt der lokale Server Vorabfrage und POST frei, einen fremden Ursprung nicht", async (t) => {
  // eigene Uhr: das Rate-Limit zählt je Adresse (hier 127.0.0.1 wie im Test davor), so beginnt ein frisches Zeitfenster
  const server = erstelleServer({ GRENZEN: { erstellenJeMinute: 2 }, jetzt: () => Date.now() + 864e6 });
  await new Promise((fertig) => server.listen(0, "127.0.0.1", fertig));
  t.after(() => new Promise((fertig) => server.close(fertig)));
  const adresse = "http://127.0.0.1:" + server.address().port + "/api/lobby";
  const vorab = (origin) => fetch(adresse, { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST", "access-control-request-headers": "content-type" } });
  const v = await vorab("null");
  assert.equal(v.status, 204);
  assert.equal(v.headers.get("access-control-allow-origin"), "null");
  assert.match(v.headers.get("access-control-allow-methods"), /POST/);
  assert.match(v.headers.get("access-control-allow-headers"), /content-type/);
  assert.equal(v.headers.get("access-control-allow-credentials"), null, "keine Cookies");
  for (const fremd of ["https://example.org", "https://informatik.elsa-oberhausen.de.example.org"]) {
    const f = await vorab(fremd);
    assert.equal(f.headers.get("access-control-allow-origin"), null, fremd);
    assert.equal(f.headers.get("access-control-allow-methods"), null, fremd);
  }
  const erstelle = (origin) => fetch(adresse, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ action: "create", skin: 1, plaetze: 4 }) });
  const a = await erstelle("null");
  assert.equal(a.status, 200);
  assert.equal(a.headers.get("access-control-allow-origin"), "null");
  assert.match(a.headers.get("vary"), /Origin/);
  assert.equal((await erstelle("https://example.org")).headers.get("access-control-allow-origin"), null);
  const gebremst = await erstelle("null");
  assert.equal(gebremst.status, 429, "das Rate-Limit gilt auch mit CORS");
  assert.equal(gebremst.headers.get("access-control-allow-origin"), "null", "die Meldung erreicht den Rahmen");
});

test("Wenn die Lobby als Worker läuft, dann gibt sie dem Sandbox-Rahmen dieselbe Freigabe", async (t) => {
  const { default: worker } = await import("../online/worker.mjs");
  const DB = createDB();
  t.after(() => DB.close());
  const env = { DB, ASSETS: { fetch: () => new Response("Datei") } };
  const v = await worker.fetch(new Request("http://localhost/api/lobby", { method: "OPTIONS", headers: { origin: "null" } }), env);
  assert.equal(v.status, 204);
  assert.equal(v.headers.get("access-control-allow-origin"), "null");
  const a = await worker.fetch(new Request("http://localhost/api/lobby", { method: "POST", headers: { origin: "null", "content-type": "application/json", "cf-connecting-ip": "test-worker" }, body: JSON.stringify({ action: "create", skin: 2, plaetze: 4 }) }), env);
  assert.equal(a.status, 200);
  assert.equal(a.headers.get("access-control-allow-origin"), "null");
  assert.equal((await a.json()).spieler[0].figur, 2);
  const f = await worker.fetch(new Request("http://localhost/api/lobby", { method: "OPTIONS", headers: { origin: "https://example.org" } }), env);
  assert.equal(f.headers.get("access-control-allow-origin"), null);
});

// ===== Paket: was hinein gehört =====

test("Wenn das Online-Paket gebaut wird, dann enthält es Kern, Töne und Musik, und alle Skripte gibt es", () => {
  for (const datei of SKRIPTE) assert.ok(existsSync(new URL(datei, WURZEL)), datei);
  for (const name of ["js/kern.js", "js/gleichschritt.js", "js/ton.js", "js/musik.js", "online/synchron.js", "online/online.js"]) assert.ok(SKRIPTE.includes(name), name);
  assert.ok(SKRIPTE.indexOf("js/ton.js") < SKRIPTE.indexOf("online/online.js"));
});

test("Wenn index.html ein Skript aus js/ lädt, dann lädt es auch das Online-Paket in derselben Reihenfolge (außer Fehlerbox, Meldung und Spielschleife)", () => {
  const html = readFileSync(new URL("index.html", WURZEL), "utf8");
  const offline = [...html.matchAll(/<script\s+src="([^"?]+)/g)].map((m) => m[1]).filter((s) => !["js/fehler.js", "js/meldung.js", "js/spiel.js"].includes(s));
  assert.deepEqual(SKRIPTE.filter((s) => s.startsWith("js/")), offline);
});

// ===== Einzeldatei für die Lernplattform (#84) =====

let einzeldatei = null; // einmal bauen (mit verkleinerten Tönen, wenn ffmpeg da ist), für alle Tests dieses Abschnitts
const gebaut = () => (einzeldatei ??= baueEinzeldatei());
const skripteIn = (html) => [...html.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)].map((m) => m[1]);

test("Wenn die Online-Einzeldatei gebaut ist, dann lädt sie nichts von außen, ist kleiner als 5 MB, und die einzige Adresse nach außen ist die Lobby", () => {
  const { html, bytes } = gebaut();
  assert.ok(bytes < 5_000_000, bytes + " Bytes");
  assert.ok(!/<script\b[^>]*\ssrc\s*=/i.test(html));
  assert.ok(!/<link\b/i.test(html));
  assert.ok(!/@import/i.test(html));
  assert.ok(!/\s(?:src|href)="(?!data:)/.test(html), "Bilder und Stil nur als data:");
  assert.ok(!/url\("(?!data:)/.test(html));
  assert.deepEqual([...new Set(html.match(/https?:\/\/[^"'\s)]+/g))], [LOBBY_PLATTFORM]);
  assert.match(html, /"grafik\/ki-platzhalter\/figuren\/spieler-1\.png":"data:image\/png;base64,/);
  assert.match(html, /"ton\/schlag\.mp3":"data:audio\/mpeg;base64,/);
  assert.ok(!/"ton\/musik\/[a-z0-9_]+\.mp3":"data:/.test(html), "Musik kommt vom Spielserver (#114)");
  assert.match(html, /window\.NACHLADBAR = \{"ton\/musik\/boss_ballmaschine\.mp3":"[0-9a-f]{10}"/);
});

test("Wenn der Spielserver läuft, dann gibt er jede Datei des Pakets heraus, auch Bilder mit Großbuchstaben im Namen", async (t) => {
  baue();
  const server = erstelleServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const dateien = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name).slice(dist.length));
  assert.ok(dateien.some((d) => d.endsWith("/kreiselFlieger.png")) && dateien.some((d) => d.endsWith("/streberSet.png")));
  const fehlt = [];
  for (const d of dateien) { const r = await fetch("http://127.0.0.1:" + server.address().port + d, { method: "HEAD" }); if (r.status !== 200) fehlt.push(d + " " + r.status); }
  assert.deepEqual(fehlt, []);
});

test("Wenn der Sandbox-Rahmen Musik vom Spielserver holt, dann ist sie für ihn freigegeben und bleibt mit Kennung dauerhaft im Zwischenspeicher; fremde Seiten und andere Dateien nicht (#114)", async (t) => {
  baue();
  const server = erstelleServer();
  await new Promise((fertig) => server.listen(0, "127.0.0.1", fertig));
  t.after(() => new Promise((fertig) => server.close(fertig)));
  const hole = (pfad, origin = "null") => fetch("http://127.0.0.1:" + server.address().port + "/" + pfad, { headers: { origin } });
  const pfad = "ton/musik/schule1.mp3", mit = await hole(pfad + "?v=" + kennungen()[pfad]);
  assert.equal(mit.status, 200);
  assert.equal(mit.headers.get("access-control-allow-origin"), "null");
  assert.match(mit.headers.get("cache-control"), /immutable/);
  assert.equal((await hole(pfad)).headers.get("cache-control"), "no-store", "ohne Kennung nicht festhalten");
  assert.equal((await hole(pfad, "https://example.org")).headers.get("access-control-allow-origin"), null);
  assert.equal((await hole("ton/schlag.mp3")).headers.get("access-control-allow-origin"), null);
});

test("Wenn auf der Selbstlernseite die Kachel statt der Solofassung steht, dann führt ihr Link auf die Online-Fassung in einem neuen Tab (#114)", () => {
  const html = baueVerweis();
  assert.match(html, /<a href="https:\/\/informatik\.elsa-oberhausen\.de\/schulschluss\/" target="_blank" rel="noopener">/);
  assert.ok(!/<script|<link/i.test(html));
  assert.ok(html.length < 200_000);
});

test("Wenn Einzeldatei und Ordner-Fassung aus demselben Code gebaut sind, dann steht spiel.js unverändert drin (gleiche Build-Kennung)", () => {
  const [vorspann, spiel] = skripteIn(gebaut().html);
  assert.equal(spiel, spielJs(), "Die Build-Kennung entsteht aus dem Quelltext; gekürzte Kommentare ergäben eine andere Kennung");
  assert.match(vorspann, /^window\.EINGEBETTET = \{/);
  assert.ok(vorspann.endsWith("window.LOBBY_ADRESSE = " + JSON.stringify(LOBBY_PLATTFORM) + ";"));
});

test("Wenn die Lobby-Adresse beim Bauen geändert wird, dann gilt sie nur in der Einzeldatei; der Ordner-Build fragt weiter relativ", () => {
  const lokal = baueEinzeldatei({ lobby: "http://127.0.0.1:8787/api/lobby" });
  assert.ok(lokal.html.includes('window.LOBBY_ADRESSE = "http://127.0.0.1:8787/api/lobby";'));
  assert.ok(!spielJs().includes("LOBBY_ADRESSE = "), "spiel.js setzt keine Adresse");
  assert.match(readFileSync(new URL("online/online.js", WURZEL), "utf8"), /window\.LOBBY_ADRESSE \|\| "api\/lobby"/);
});

test("Wenn das Offline-Spiel (index.html, Einzeldatei) geladen wird, dann gehört der Online-Teil nicht dazu", () => {
  const html = readFileSync(new URL("index.html", WURZEL), "utf8");
  assert.equal(/online\/|synchron|api\/lobby/.test(html), false);
  const skripte = [...html.matchAll(/<script\s+src="([^"?]+)/g)].map((m) => m[1]);
  assert.ok(skripte.length > 5 && skripte.every((s) => s.startsWith("js/")), skripte.join(", "));
});

test("Wenn die Online-Seite die Figuren zeigt, dann kommen Namen und Anzahl aus dem Kern (keine eigenen Namen in der Seite)", () => {
  const html = readFileSync(new URL("online/client/index.html", WURZEL), "utf8");
  assert.equal((html.match(/class="hero"/g) || []).length, 0, "die Figurenknöpfe baut online.js aus Kern.CHARAKTERE");
  const huelle = readFileSync(new URL("online/online.js", WURZEL), "utf8");
  assert.match(huelle, /Kern\.CHARAKTERE/);
  assert.match(huelle, /Kern\.neuesSpiel\(seed, \{[^}]*\bfigur\b/, "der Start übergibt die Figur je Spieler an Kern.neuesSpiel");
  assert.equal(/z\.spieler\[1\]\.[xy]\s*[+-]?=/.test(huelle), false, "die Hülle versetzt keine Figur (Startplätze: Kern)");
});

// ===== Ablauf mit Vorhersage und Zurückspulen (aus PR #51) =====

const start2 = (seed, opt) => Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: 2, ...opt });

test("Wenn beide ihre Fähigkeit nutzen, dann stimmen Ziel, Ladung und Auslösezeitpunkt überein", () => {
  const start = start2(114);
  start.spieler.forEach((s) => Object.assign(s, { aktiv: "overheadprojektor", ladung: 3 }));
  const inputs = start.spieler.map((s, i) => ({ aktiv: true, ziel: { x: s.x, y: s.y + (i ? 1 : -1) } }));
  const sims = [0, 1].map((role) => Synchron.neu(start, role, Kern, Gleichschritt));
  sims.forEach((sim, i) => sim.advance(() => inputs[i]));
  sims.forEach((sim, i) => sim.receive(1 - i, sims[1 - i].packet()));
  const expected = Kern.tick(start, inputs);
  assert.deepEqual(expected.spieler.map((s) => s.ladung), [0, 0]);
  sims.forEach((sim) => {
    assert.deepEqual(sim.stable, expected);
    sim.advance(() => ({}));
    assert.deepEqual(sim.state, Kern.tick(expected, [{}, {}]));
  });
});

test("Wenn die Verbindung abreißt, dann endet der Vorlauf nach 48 Schritten und die Eingabe wird beim Warten nicht abgeholt", () => {
  const sim = Synchron.neu(start2(7), 0, Kern, Gleichschritt);
  for (let n = 0; n < 48; n++) assert.equal(sim.advance(() => ({})), true);
  let abgeholt = 0;
  assert.equal(sim.advance(() => (abgeholt++, {})), false);
  assert.equal(abgeholt, 0, "ein Klick während des Wartens geht nicht verloren");
  sim.receive(1, { from: 0, moves: [Gleichschritt.NEUTRAL] });
  assert.equal(sim.advance(() => ({})), true);
});

// Zwei Rechner, feste Eingaben, Pakete verspätet, doppelt und in anderer Reihenfolge. Liefert die beiden Teilnehmer und den Lauf ohne Netz.
function spiele(schritte, opt = {}) {
  let expected = start2(114, { figur: [3, 5] });
  const a = Synchron.neu(opt.startA || expected, 0, Kern, Gleichschritt);
  const b = Synchron.neu(expected, 1, Kern, Gleichschritt);
  let old = a.packet();
  for (let n = 0; n < schritte; n++) {
    const left = { rechts: n % 60 < 30, links: n % 60 >= 30, werfen: n % 5 === 0, ziel: { x: 4, y: 3 } };
    const right = { unten: n % 50 < 25, oben: n % 50 >= 25, schlagen: n % 11 === 0, ziel: { x: 6, y: 7 } };
    expected = Kern.tick(expected, [left, right]);
    const liefA = a.advance(() => left), liefB = b.advance(() => right);
    if (opt.nachSchritt) opt.nachSchritt(n, a, b, liefA, liefB);
    else assert.ok(liefA && liefB);
    if (n % 9 === 0) a.receive(1, b.packet());
    if (n % 13 === 0) {
      const current = a.packet();
      b.receive(0, current);
      b.receive(0, old);
      b.receive(0, current);
      old = current;
    }
  }
  return { a, b, expected };
}

test("Wenn Pakete verspätet, doppelt und in anderer Reihenfolge eintreffen, dann bleibt der Spielstand gleich", () => {
  const { a, b, expected } = spiele(360);
  a.receive(1, b.packet());
  b.receive(0, a.packet());
  assert.deepEqual(a.stable, expected);
  assert.deepEqual(b.stable, expected);
  // Erst die Antwort auf das letzte Paket bestätigt auch dessen Eingaben.
  a.receive(1, b.packet());
  assert.equal(a.packet().moves.length, 2);
  assert.equal(b.packet().moves.length, 2);
});

test("Wenn ein unverständliches Paket ankommt, dann wird es ignoriert und der Spielstand bleibt", () => {
  const sim = Synchron.neu(start2(7), 0, Kern, Gleichschritt);
  sim.advance(() => ({}));
  const vorher = sim.state;
  for (const paket of [null, "text", {}, { from: 0 }, { from: 0, moves: [[2048, 0, 0, 0]] }, { from: 0, moves: [[0, 0, 0]] }, { from: -1, moves: [] }, { from: 0.5, moves: [] },
    { from: 0, moves: [Gleichschritt.NEUTRAL], sum: "x" }, { from: 0, moves: [Gleichschritt.NEUTRAL], sum: [60, 1.5] }, { from: 0, moves: Array(129).fill(Gleichschritt.NEUTRAL) }])
    assert.equal(sim.receive(1, paket), false, JSON.stringify(paket));
  assert.equal(sim.state, vorher);
  assert.equal(sim.gap, -1);
});

// ===== Prüfsummen (#21) =====

test("Wenn beide Rechner gleich rechnen, dann tauschen sie jede Sekunde eine Prüfsumme und es gibt keine Abweichung", () => {
  const { a, b } = spiele(600);
  assert.equal(Synchron.PRUEF_ABSTAND, 60);
  assert.deepEqual(a.packet().sum.length, 2);
  assert.equal(a.packet().sum[0] % 60, 0);
  assert.equal(a.abweichung, null);
  assert.equal(b.abweichung, null);
  assert.ok(a.geprueft >= 5 && b.geprueft >= 5, "verglichene Prüfpunkte: " + a.geprueft + " / " + b.geprueft);
  assert.ok(a.geprueft <= 10 && b.geprueft <= 10, "jeder Prüfpunkt zählt nur einmal");
});

test("Wenn der Zustand eines Rechners verfälscht ist, dann bemerken es beide am nächsten Prüfpunkt und kein Schritt läuft mehr", () => {
  const richtig = start2(114, { figur: [3, 5] });
  const falsch = { ...richtig, spieler: richtig.spieler.map((s, k) => (k === 1 ? { ...s, x: s.x + 1 / 1024 } : s)) }; // Rechner A sieht Figur 2 einen Hauch daneben
  const stand = {};
  const { a, b } = spiele(400, { startA: falsch, nachSchritt(n, a, b) { if ((a.abweichung || b.abweichung) && stand.n === undefined) stand.n = n; } });
  assert.ok(stand.n !== undefined && stand.n < 200, "bemerkt nach wenigen Sekunden, bei Schritt " + stand.n);
  a.receive(1, b.packet());
  b.receive(0, a.packet());
  for (const sim of [a, b]) {
    assert.ok(sim.abweichung, "beide haben die Abweichung");
    assert.equal(sim.abweichung.schritt % 60, 0);
    assert.notEqual(sim.abweichung.eigene, sim.abweichung.fremde);
    let abgeholt = 0;
    assert.equal(sim.advance(() => (abgeholt++, {})), false, "der Run läuft nicht weiter");
    assert.equal(abgeholt, 0);
  }
  assert.equal(a.abweichung.schritt, b.abweichung.schritt);
  assert.deepEqual([a.abweichung.eigene, a.abweichung.fremde], [b.abweichung.fremde, b.abweichung.eigene]);
});

test("Wenn eine Prüfsumme für einen Schritt kommt, der noch nicht bestätigt ist, dann wird erst verglichen, wenn der eigene Rechner so weit ist", () => {
  const start = start2(7);
  const sim = Synchron.neu(start, 0, Kern, Gleichschritt);
  let erwartet = start;
  for (let n = 0; n < 60; n++) erwartet = Kern.tick(erwartet, [{}, {}]);
  sim.receive(1, { from: 0, moves: [], aus: 0, sum: [60, Gleichschritt.pruefsumme(erwartet)] });
  assert.equal(sim.geprueft, 0);
  for (let n = 0; n < 60; n++) {
    sim.advance(() => ({}));
    sim.receive(1, { from: n, moves: [Gleichschritt.NEUTRAL] });
  }
  assert.equal(sim.geprueft, 1);
  assert.equal(sim.abweichung, null);
});

// ===== Drei und vier Rechner (#98) =====

// Ein Netz aus n Rechnern: jeder schickt jedem in jedem Bild ein Paket. Pakete gehen verloren, kommen später und überholen sich; dazu laufen die Rechner verschieden schnell.
// weg: { platz, bild } steigt aus (danach schickt er nichts mehr). Die Lobby spielt der Test selbst: erst einfrieren, dann die kleinste gemeldete Zahl.
function netz(n, bilder, { verlust = 0.2, verzug = 6, streuung = 8, seed = 1, weg = [], spiel = {}, start: anfang } = {}) {
  let z = seed;
  const zufall = () => { z = (z + 0x6d2b79f5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const start = anfang || Kern.neuesSpiel(100 + seed, { phase: "spiel", spielerAnzahl: n, ...spiel });
  const sims = Array.from({ length: n }, (_, k) => Synchron.neu(start, k, Kern, Gleichschritt));
  const gespielt = sims.map(() => []), da = sims.map(() => true), offen = [], ausstiege = [], wann = {};
  const eingabe = (k, i) => ({ rechts: (i + k * 17) % 60 < 25, links: (i + k * 17) % 60 >= 35, unten: (i + k * 11) % 50 < 20, oben: (i + k * 11) % 50 >= 30, werfen: i % (4 + k) === 0, schlagen: i % 13 === k, ziel: { x: 4 + k, y: 3 }, wahl: i % 90 === 0 ? k % 3 : undefined });
  const lebende = () => sims.map((_, k) => k).filter((k) => da[k]);
  for (let bild = 0; bild < bilder; bild++) {
    for (const w of weg) if (w.bild === bild) { da[w.platz] = false; ausstiege.push({ platz: w.platz, gesehen: {}, bild }); }
    for (const a of ausstiege) {
      const rest = lebende();
      for (const k of rest) if (a.gesehen[k] === undefined && bild > a.bild + 5 + k * 9) { sims[k].einfrieren(a.platz); a.gesehen[k] = sims[k].haben[a.platz]; } // jeder erfährt es zu einer anderen Zeit
      if (a.schluss === undefined && rest.every((k) => a.gesehen[k] !== undefined)) { a.schluss = Math.min(...rest.map((k) => a.gesehen[k])); a.spanne = Math.max(...rest.map((k) => a.gesehen[k])) - a.schluss; a.ab = bild; }
      if (a.schluss !== undefined) for (const k of rest) if (bild === a.ab + 1 + k * 7) sims[k].ausstieg(a.platz, a.schluss);
    }
    for (const k of lebende()) {
      if (zufall() < 0.05) continue; // ein Bild ausgelassen
      if (sims[k].advance(() => { const e = eingabe(k, gespielt[k].length); gespielt[k].push(e); return e; })) wann[k] = bild;
    }
    for (const k of lebende()) for (const an of lebende()) if (an !== k && zufall() >= verlust) offen.push({ da: bild + verzug + Math.floor(zufall() * streuung), von: k, an, paket: JSON.stringify(sims[k].packet(zufall() < 0.8 ? an : undefined)) });
    for (let i = offen.length - 1; i >= 0; i--) if (offen[i].da <= bild) { const [p] = offen.splice(i, 1); if (da[p.an]) sims[p.an].receive(p.von, JSON.parse(p.paket)); }
  }
  // Danach in Ruhe alles austauschen
  for (let runde = 0; runde < 4; runde++) for (const k of lebende()) for (const an of lebende()) if (an !== k) sims[an].receive(k, sims[k].packet(an));
  return { sims, start, gespielt, ausstiege, lebende: lebende() };
}
// Derselbe Lauf ohne Netz: alle Eingaben in Reihenfolge, die Figur steigt am vereinbarten Schritt aus
function ohneNetz({ start, gespielt, ausstiege, lebende }) {
  const schritte = Math.min(...lebende.map((k) => gespielt[k].length));
  let z = start;
  for (let i = 0; i < schritte; i++) z = Kern.tick(z, gespielt.map((g, k) => {
    const a = ausstiege.find((x) => x.platz === k);
    if (a && i >= a.schluss) return { ausgestiegen: true };
    const e = g[i];
    return Gleichschritt.dekodiere(Gleichschritt.kodiere(e.werfen || e.schlagen || e.aktiv ? e : { ...e, ziel: null }));
  }));
  return { z, schritte };
}
function pruefeGleich(lauf, wo) {
  const { z, schritte } = ohneNetz(lauf);
  for (const k of lauf.lebende) {
    assert.equal(lauf.sims[k].abweichung, null, wo + ": Rechner " + k + " ohne Abweichung");
    const s = lauf.sims[k].stable;
    assert.ok(s.statistik.ticks > 0);
    assert.deepEqual(s, z, wo + ": Rechner " + k);
  }
  const summen = lauf.lebende.map((k) => { const p = lauf.sims[k].packet(); return p.sum && p.sum.join(); });
  assert.equal(new Set(summen).size, 1, wo + ": gleiche letzte Prüfsumme " + summen);
  return schritte;
}

test("Wenn zwei bis vier Rechner bei Paketverlust, Verzögerung und vertauschter Reihenfolge spielen, dann haben alle denselben Spielstand wie ohne Netz", () => {
  for (const n of [2, 3, 4]) for (const [seed, verlust, verzug, streuung] of [[1, 0, 1, 1], [2, 0.3, 4, 12], [3, 0.6, 10, 20]]) {
    const wo = n + " Rechner, Verlust " + verlust;
    const lauf = netz(n, 600, { seed, verlust, verzug, streuung });
    const schritte = pruefeGleich(lauf, wo);
    assert.ok(schritte > 250, wo + ": " + schritte + " Schritte");
    lauf.sims.forEach((s) => assert.ok(s.geprueft >= 3 * (n - 1), wo + ": Prüfsummen mit jedem verglichen, " + s.geprueft));
  }
});

test("Wenn einer von vieren aussteigt, dann nehmen ihn alle im selben Schritt heraus und spielen weiter, auch wenn sie verschieden viel von ihm bekommen haben", () => {
  let verschieden = 0;
  for (const platz of [0, 1, 3]) for (const seed of [4, 5, 6]) { // 0 = der Host
    const lauf = netz(4, 700, { seed, verlust: 0.4, verzug: 5, streuung: 15, weg: [{ platz, bild: 200 + seed * 7 }] });
    const wo = "Platz " + platz + ", Seed " + seed;
    if (lauf.ausstiege[0].spanne > 0) verschieden++;
    const schritte = pruefeGleich(lauf, wo);
    assert.ok(schritte > lauf.ausstiege[0].schluss + 200, wo + ": es geht weiter (" + schritte + " Schritte, Ausstieg bei " + lauf.ausstiege[0].schluss + ")");
    lauf.lebende.forEach((k) => assert.deepEqual(lauf.sims[k].stable.spieler.map((s) => !!s.raus), [0, 1, 2, 3].map((q) => q === platz), wo));
  }
  assert.ok(verschieden >= 5, "der Fall, dass jemand zurückgehen muss, kam vor: " + verschieden);
});

test("Wenn nacheinander oder zugleich mehrere aussteigen, dann spielt auch der Letzte allein weiter", () => {
  for (const weg of [[{ platz: 1, bild: 150 }, { platz: 2, bild: 160 }], [{ platz: 0, bild: 200 }, { platz: 3, bild: 200 }], [{ platz: 0, bild: 100 }, { platz: 1, bild: 220 }, { platz: 3, bild: 230 }]]) {
    const lauf = netz(4, 700, { seed: 8, verlust: 0.3, weg });
    const wo = JSON.stringify(weg);
    const schritte = pruefeGleich(lauf, wo);
    assert.ok(schritte > 400, wo + ": " + schritte);
    assert.equal(lauf.sims[lauf.lebende[0]].stable.spieler.filter((s) => !s.raus).length, 4 - weg.length);
  }
  const zwei = netz(2, 500, { seed: 9, weg: [{ platz: 0, bild: 100 }] });
  assert.ok(zwei.gespielt[1].length > 400);
  assert.deepEqual(zwei.sims[1].wartetAuf, []);
  pruefeGleich(zwei, "zu zweit, der Host geht");
});

test("Wenn jemand während der Kartenwahl aussteigt, dann warten die anderen nicht auf seine Karte", () => {
  const roh = Kern.neuesSpiel(7, { phase: "spiel", spielerAnzahl: 4 });
  const start = { ...roh, spieler: roh.spieler.map((s) => ({ ...s, erfahrung: Kern.schwelle(s.stufe) })) };
  const sims = [0, 1, 2, 3].map((k) => Synchron.neu(start, k, Kern, Gleichschritt));
  const runde = (wer, wahl) => { wer.forEach((k) => sims[k].advance(() => (wahl === undefined ? {} : { wahl }))); wer.forEach((k) => wer.forEach((an) => k !== an && sims[an].receive(k, sims[k].packet(an)))); };
  runde([0, 1, 2, 3]);
  runde([0, 1, 2]); // Platz 3 ist weg
  assert.equal(sims[0].state.phase, "levelup");
  runde([0, 1, 2], 1);
  assert.deepEqual(sims[0].wartetAuf, [3]);
  [0, 1, 2].forEach((k) => sims[k].einfrieren(3));
  assert.deepEqual(sims[0].haben, [null, null, null, 1]);
  [0, 1, 2].forEach((k) => sims[k].ausstieg(3, 1));
  assert.equal(sims[0].haben, undefined);
  runde([0, 1, 2]);
  for (const k of [0, 1, 2]) assert.equal(sims[k].stable.phase, "spiel");
});

test("Wenn online eine Person den Boss Rush startet (#96), dann beginnt er auf allen Rechnern im selben Schritt, und die Spielstände bleiben gleich, auch wenn jemand mitten im Kampf aussteigt", () => {
  for (const n of [2, 4]) for (const platz of [0, 1]) {
    const roh = Kern.neuesSpiel(31, { phase: "spiel", spielerAnzahl: n });
    const start = { ...roh, phase: "sieg", sperre: 0, spieler: roh.spieler.map((s) => ({ ...s, herzen: 40, herzenMax: 40 })) }; // Figur 1 drückt im ersten Schritt; die anderen erfahren es erst mit dem ersten Paket und rechnen zurück
    const lauf = netz(n, 700, { seed: 20 + n + platz, verlust: 0.3, start, weg: [{ platz, bild: 300 }] });
    const wo = n + " Rechner, Platz " + platz + " geht";
    pruefeGleich(lauf, wo);
    for (const k of lauf.lebende) {
      const s = lauf.sims[k].stable;
      assert.deepEqual([s.bossRush.stufe, s.bossRush.figuren, s.spieler.map((f) => !!f.raus).indexOf(true)], ["kampf", n, platz], wo);
      assert.ok(s.bossRush.ticks > 300, wo + ": Schritte im Boss Rush " + s.bossRush.ticks);
    }
  }
});

test("Wenn online jemand zwischen zwei Kämpfen aussteigt (Jubel, Belohnung, Pause, #96), dann kommt für die anderen überall derselbe nächste Kampf", () => {
  const roh = Kern.neuesSpiel(32, { phase: "spiel", spielerAnzahl: 3 });
  const kampf = Kern.tick({ ...roh, phase: "sieg", sperre: 0, spieler: roh.spieler.map((s) => ({ ...s, herzen: 40, herzenMax: 40 })) }, [{ wahl: Kern.BOSSRUSH.eingabe }]);
  const start = { ...kampf, gegner: [], bossRush: { ...kampf.bossRush, geschafft: 1, zeiten: [1], stufe: "jubel", rest: 60 } };
  const phasen = new Set();
  for (const bild of [30, 75, 110, 170, 260]) {
    const lauf = netz(3, 800, { seed: 40 + bild, verlust: 0.3, start, weg: [{ platz: 1, bild }] });
    pruefeGleich(lauf, "Ausstieg in Bild " + bild);
    let z = start; // Wo war das Spiel beim Ausstieg?
    for (let i = 0; i < lauf.ausstiege[0].schluss; i++) z = Kern.tick(z, lauf.gespielt.map((g) => g[i]));
    phasen.add(z.phase + "/" + z.bossRush.stufe);
    for (const k of lauf.lebende) assert.deepEqual([lauf.sims[k].stable.bossRush.nr, lauf.sims[k].stable.gegner[0].typ], [1, "ballmaschine"], "Bild " + bild);
  }
  for (const p of ["spiel/jubel", "levelup/pause", "spiel/pause"]) assert.ok(phasen.has(p), p + " kam vor: " + [...phasen]);
});

test("Wenn einer von vier Rechnern anders rechnet, dann bemerken es alle", () => {
  const start = Kern.neuesSpiel(114, { phase: "spiel", spielerAnzahl: 4 });
  const falsch = { ...start, spieler: start.spieler.map((s, k) => (k === 1 ? { ...s, x: s.x + 1 / 1024 } : s)) };
  const sims = [0, 1, 2, 3].map((k) => Synchron.neu(k === 2 ? falsch : start, k, Kern, Gleichschritt));
  for (let n = 0; n < 130; n++) {
    sims.forEach((s) => s.advance(() => ({ rechts: n % 40 < 20 })));
    sims.forEach((s, k) => sims.forEach((q, an) => k !== an && q.receive(k, s.packet(an))));
  }
  assert.deepEqual(sims.map((s) => s.abweichung && s.abweichung.platz), [2, 2, 0, 2]);
});
