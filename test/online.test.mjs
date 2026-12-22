// Online-Koop (#19, #21): Lobby (Plätze, Start, Absicherung), Ablauf mit Vorhersage und Zurückspulen (online/synchron.js), Prüfsummen, Paket.
// Lobby, Zurückspulen und die ersten sechs Tests stammen aus PR #51; Obergrenze, Rate-Limit, SDP-Prüfung und Prüfsummen sind ergänzt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createDB } from "../online/sqlite.mjs";
import { lobby, signalGueltig, freiGueltig, GRENZEN } from "../online/lobby.mjs";
import { erstelleServer } from "../online/server.mjs";
import { SKRIPTE, spielJs, baueEinzeldatei, LOBBY_PLATTFORM } from "../online/build.mjs";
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
      body: JSON.stringify({ ...data, action }),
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
  await send("create", { skin: Kern.CHARAKTERE.length + 1 }, 400);
  const a = await send("create", { skin: 1 });
  await send("join", { code: a.code, skin: 2 });
  await send("start", a);
  for (const packet of [
    { from: -1, moves: [] },
    { from: 0, moves: [[2048, 0, 0, 0]] },
    { from: 0, moves: [[0, 0, 32768, 0]] },
    { from: 0, moves: [], signal: "abc" },
    { from: 0, moves: [], ack: -1 },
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
  for (let figur = 1; figur <= Kern.CHARAKTERE.length; figur++) assert.equal((await send("create", { skin: figur })).first, figur);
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
  await send("sync", { ...a, packet: { from: 0, moves: [], signal: SDP, sum: [60, 4294967295] } });
  const beimGast = JSON.parse((await send("sync", b)).peer);
  assert.equal(beimGast.signal, SDP);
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

test("Wenn beide dieselbe Spielversion haben, dann sieht jede Seite Version und Freischaltungen der anderen und der Start geht", async (t) => {
  const send = setup(t);
  const a = await send("create", { skin: 1, ver: "0A1B2C3D", frei: ["zirkel", "pausenbrot"] });
  const b = await send("join", { code: a.code, skin: 2, ver: "0A1B2C3D", frei: ["taschenrechner"] });
  assert.deepEqual([b.hostVer, b.hostFrei, b.guestVer, b.guestFrei], ["0A1B2C3D", "zirkel,pausenbrot", "0A1B2C3D", "taschenrechner"]);
  const start = await send("start", a);
  assert.deepEqual([start.guestVer, start.guestFrei], ["0A1B2C3D", "taschenrechner"]);
  assert.ok(!JSON.stringify(start).includes(a.token));
});

test("Wenn der Host den Easy Mode wählt, dann sieht der Gast ihn beim Beitreten und Start; der Gast kann ihn nicht ändern (#83)", async (t) => {
  const send = setup(t);
  const a = await send("create", { skin: 1, ver: "0A1B2C3D", frei: [], easy: true });
  assert.equal(a.easy, 1);
  const b = await send("join", { code: a.code, skin: 2, ver: "0A1B2C3D", frei: [], easy: false });
  assert.equal(b.easy, 1, "die Wahl des Gasts zählt nicht");
  assert.equal((await send("start", a)).easy, 1);
  assert.equal((await send("sync", b)).easy, 1);
  const normal = await send("create", { skin: 1, ver: "0A1B2C3D", frei: [] });
  assert.equal(normal.easy, 0, "ohne Angabe: normal");
  for (const easy of ["ja", 1, null, {}]) await send("create", { skin: 1, ver: "0A1B2C3D", frei: [], easy }, 400);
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

test("Wenn die Spielversionen verschieden sind, dann startet die Lobby nicht und meldet es klar; nach dem Verlassen des Gasts geht es wieder", async (t) => {
  const send = setup(t);
  const a = await send("create", { skin: 1, ver: "0A1B2C3D", frei: [] });
  const b = await send("join", { code: a.code, skin: 2, ver: "FFFFFFFF", frei: [] });
  assert.notEqual(b.hostVer, b.guestVer);
  assert.match((await send("start", a, 409)).message, /Spielversionen sind verschieden/);
  assert.equal((await send("sync", a)).started, 0);
  await send("leave", b);
  assert.equal((await send("sync", a)).guestVer, null, "die Angaben des Gasts sind mit ihm gegangen");
  const c = await send("join", { code: a.code, skin: 3, ver: "0A1B2C3D", frei: ["zirkel"] });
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
  await send("start", alt); // beide ohne Angabe: wie bisher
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
  const erstelle = () => fetch(basis + "/api/lobby", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "create", skin: 1 }) });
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
  const erstelle = (origin) => fetch(adresse, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ action: "create", skin: 1 }) });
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
  const a = await worker.fetch(new Request("http://localhost/api/lobby", { method: "POST", headers: { origin: "null", "content-type": "application/json", "cf-connecting-ip": "test-worker" }, body: JSON.stringify({ action: "create", skin: 2 }) }), env);
  assert.equal(a.status, 200);
  assert.equal(a.headers.get("access-control-allow-origin"), "null");
  assert.equal((await a.json()).first, 2);
  const f = await worker.fetch(new Request("http://localhost/api/lobby", { method: "OPTIONS", headers: { origin: "https://example.org" } }), env);
  assert.equal(f.headers.get("access-control-allow-origin"), null);
});

// ===== Paket: was hinein gehört =====

test("Wenn das Online-Paket gebaut wird, dann enthält es Kern, Töne und Musik, und alle Skripte gibt es", () => {
  for (const datei of SKRIPTE) assert.ok(existsSync(new URL(datei, WURZEL)), datei);
  for (const name of ["js/kern.js", "js/gleichschritt.js", "js/ton.js", "js/musik.js", "online/synchron.js", "online/online.js"]) assert.ok(SKRIPTE.includes(name), name);
  assert.ok(SKRIPTE.indexOf("js/ton.js") < SKRIPTE.indexOf("online/online.js"));
});

test("Wenn index.html ein Skript aus js/ lädt, dann lädt es auch das Online-Paket in derselben Reihenfolge (außer Fehlerbox, Meldung, Debug-Modus und Spielschleife)", () => {
  const html = readFileSync(new URL("index.html", WURZEL), "utf8");
  const offline = [...html.matchAll(/<script\s+src="([^"?]+)/g)].map((m) => m[1]).filter((s) => !["js/fehler.js", "js/meldung.js", "js/debug.js", "js/spiel.js"].includes(s));
  assert.deepEqual(SKRIPTE.filter((s) => s.startsWith("js/")), offline);
});

// ===== Einzeldatei für die Lernplattform (#84) =====

let einzeldatei = null; // einmal bauen (mit verkleinerter Musik, wenn ffmpeg da ist), für alle Tests dieses Abschnitts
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
});

test("Wenn Einzeldatei und Ordner-Fassung aus demselben Code gebaut sind, dann steht spiel.js unverändert drin (gleiche Build-Kennung)", () => {
  const [vorspann, spiel] = skripteIn(gebaut().html);
  assert.equal(spiel, spielJs(), "Die Build-Kennung entsteht aus dem Quelltext; gekürzte Kommentare ergäben eine andere Kennung");
  assert.match(vorspann, /^window\.EINGEBETTET = \{/);
  assert.ok(vorspann.endsWith("window.LOBBY_ADRESSE = " + JSON.stringify(LOBBY_PLATTFORM) + ";"));
});

test("Wenn die Lobby-Adresse beim Bauen geändert wird, dann gilt sie nur in der Einzeldatei; der Ordner-Build fragt weiter relativ", () => {
  const lokal = baueEinzeldatei({ lobby: "http://127.0.0.1:8787/api/lobby", musik: false });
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
  sims.forEach((sim, i) => sim.receive(sims[1 - i].packet()));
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
  sim.receive({ from: 0, moves: [Gleichschritt.NEUTRAL] });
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
    if (n % 9 === 0) a.receive(b.packet());
    if (n % 13 === 0) {
      const current = a.packet();
      b.receive(current);
      b.receive(old);
      b.receive(current);
      old = current;
    }
  }
  return { a, b, expected };
}

test("Wenn Pakete verspätet, doppelt und in anderer Reihenfolge eintreffen, dann bleibt der Spielstand gleich", () => {
  const { a, b, expected } = spiele(360);
  a.receive(b.packet());
  b.receive(a.packet());
  assert.deepEqual(a.stable, expected);
  assert.deepEqual(b.stable, expected);
  // Erst die Antwort auf das letzte Paket bestätigt auch dessen Eingaben.
  a.receive(b.packet());
  assert.equal(a.packet().moves.length, 2);
  assert.equal(b.packet().moves.length, 2);
});

test("Wenn ein unverständliches Paket ankommt, dann wird es ignoriert und der Spielstand bleibt", () => {
  const sim = Synchron.neu(start2(7), 0, Kern, Gleichschritt);
  sim.advance(() => ({}));
  const vorher = sim.state;
  for (const paket of [null, "text", {}, { from: 0 }, { from: 0, moves: [[2048, 0, 0, 0]] }, { from: 0, moves: [[0, 0, 0]] }, { from: -1, moves: [] }, { from: 0.5, moves: [] },
    { from: 0, moves: [Gleichschritt.NEUTRAL], sum: "x" }, { from: 0, moves: [Gleichschritt.NEUTRAL], sum: [60, 1.5] }, { from: 0, moves: Array(129).fill(Gleichschritt.NEUTRAL) }])
    assert.equal(sim.receive(paket), false, JSON.stringify(paket));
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
  a.receive(b.packet());
  b.receive(a.packet());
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
  sim.receive({ from: 0, moves: [], sum: [60, Gleichschritt.pruefsumme(erwartet)] });
  assert.equal(sim.geprueft, 0);
  for (let n = 0; n < 60; n++) {
    sim.advance(() => ({}));
    sim.receive({ from: n, moves: [Gleichschritt.NEUTRAL] });
  }
  assert.equal(sim.geprueft, 1);
  assert.equal(sim.abweichung, null);
});
