"use strict";
// Reine Hilfsfunktionen der Prüfseite (ohne Browser-Objekte, mit node --test prüfbar).
var Hilfen = (function () {
  // kurzer Code: nur die nötigen Felder (ufrag, pwd, Fingerprint, Rolle, UDP-Kandidaten)
  function kuerzen(sdp) {
    var l = sdp.split(/\r?\n/), o = { c: [] };
    l.forEach(function (z) {
      var m;
      if ((m = /^a=ice-ufrag:(.*)/.exec(z))) o.u = m[1];
      else if ((m = /^a=ice-pwd:(.*)/.exec(z))) o.p = m[1];
      else if ((m = /^a=fingerprint:sha-256 (.*)/.exec(z))) o.f = m[1].replace(/:/g, "");
      else if ((m = /^a=setup:(.*)/.exec(z))) o.s = m[1] === "actpass" ? "A" : m[1][0];
      else if ((m = /^a=candidate:(.*)/.exec(z)) && !/ TCP /.test(z)) o.c.push(m[1]);
    });
    return o.u + "|" + o.p + "|" + o.f + "|" + o.s + "|" + o.c.join(";");
  }
  function entkuerzen(code) {
    var t = code.split("|"), f = t[2].match(/../g).join(":").toUpperCase();
    var s = { a: "active", p: "passive", A: "actpass" }[t[3]] || t[3];
    var z = ["v=0", "o=- 1 1 IN IP4 0.0.0.0", "s=-", "t=0 0", "a=group:BUNDLE 0",
      "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0", "a=mid:0",
      "a=ice-ufrag:" + t[0], "a=ice-pwd:" + t[1], "a=fingerprint:sha-256 " + f, "a=setup:" + s,
      "a=sctp-port:5000", "a=max-message-size:262144"];
    (t[4] || "").split(";").forEach(function (c) { if (c) z.push("a=candidate:" + c); });
    return z.join("\r\n") + "\r\n";
  }
  // Text (Base64 von SDP oder kurzem Code) -> SDP
  function dekodierenText(text) {
    return text.indexOf("v=0") === 0 ? text : entkuerzen(text);
  }
  function zugang(sdp) {
    return { ufrag: /a=ice-ufrag:(.*?)\r?\n/.exec(sdp)[1], pwd: /a=ice-pwd:(.*?)\r?\n/.exec(sdp)[1] };
  }
  // ufrag und pwd ersetzen (damit ein früher gezeigter Antwortcode gültig bleibt)
  function ersetzeZugang(sdp, ufrag, pwd) {
    return sdp.replace(/a=ice-ufrag:[^\r\n]*/g, "a=ice-ufrag:" + ufrag).replace(/a=ice-pwd:[^\r\n]*/g, "a=ice-pwd:" + pwd);
  }
  function statistik(werte) {
    var s = werte.slice().sort(function (a, b) { return a - b; });
    if (!s.length) return null;
    var m = s.length >> 1;
    return { n: s.length, min: s[0], median: s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2, max: s[s.length - 1] };
  }
  return { kuerzen: kuerzen, entkuerzen: entkuerzen, dekodierenText: dekodierenText, zugang: zugang, ersetzeZugang: ersetzeZugang, statistik: statistik };
})();
if (typeof module !== "undefined") module.exports = Hilfen;
