const test = require("node:test");
const assert = require("node:assert");
const H = require("../prototypen/webrtc/hilfen.js");

const SDP = [
  "v=0", "o=- 1 0 IN IP4 0.0.0.0", "s=-", "t=0 0", "a=fingerprint:sha-256 AB:CD:EF:01",
  "a=group:BUNDLE 0", "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0",
  "a=ice-ufrag:uf12", "a=ice-pwd:pw345678", "a=setup:actpass", "a=mid:0",
  "a=candidate:0 1 UDP 2122252543 abc.local 50000 typ host",
  "a=candidate:1 1 TCP 2105524479 abc.local 9 typ host tcptype active", "",
].join("\r\n");

test("kürzen behält Zugang, Fingerprint, Rolle und nur UDP-Kandidaten", () => {
  assert.strictEqual(H.kuerzen(SDP), "uf12|pw345678|ABCDEF01|A|0 1 UDP 2122252543 abc.local 50000 typ host");
});
test("Entkürzen ergibt SDP mit denselben Feldern (Rundreise)", () => {
  const sdp = H.entkuerzen(H.kuerzen(SDP));
  assert.match(sdp, /a=fingerprint:sha-256 AB:CD:EF:01\r\n/);
  assert.match(sdp, /a=setup:actpass\r\n/);
  assert.strictEqual(H.kuerzen(sdp), H.kuerzen(SDP));
});
test("Code ohne Kandidaten (Antwort im Modus Wiederholen) lässt sich entkürzen", () => {
  const code = "u|p|ABCDEF01|a|";
  const sdp = H.entkuerzen(code);
  assert.match(sdp, /a=setup:active\r\n/);
  assert.ok(!/a=candidate/.test(sdp));
  assert.strictEqual(H.kuerzen(sdp), code);
});
test("dekodierenText erkennt volles SDP und kurzen Code", () => {
  assert.strictEqual(H.dekodierenText(SDP), SDP);
  assert.match(H.dekodierenText("u|p|ABCDEF01|p|"), /^v=0/);
});
test("ersetzeZugang tauscht ufrag und pwd, sonst nichts", () => {
  const neu = H.ersetzeZugang(SDP, "NEU", "GEHEIM");
  assert.deepStrictEqual(H.zugang(neu), { ufrag: "NEU", pwd: "GEHEIM" });
  assert.strictEqual(neu.replace("NEU", "uf12").replace("GEHEIM", "pw345678"), SDP);
});
test("ersetzeZugang ersetzt alle Vorkommen (mehrere Medienabschnitte)", () => {
  const doppelt = SDP + SDP;
  const neu = H.ersetzeZugang(doppelt, "X", "Y");
  assert.strictEqual(neu.match(/a=ice-ufrag:X/g).length, 2);
  assert.ok(!/uf12|pw345678/.test(neu));
});
test("statistik: Median und Maximum", () => {
  assert.deepStrictEqual(H.statistik([5, 1, 3]), { n: 3, min: 1, median: 3, max: 5 });
  assert.strictEqual(H.statistik([1, 2, 3, 10]).median, 2.5);
  assert.strictEqual(H.statistik([]), null);
});
