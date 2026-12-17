"use strict";
var pc = null, dc = null, pings = {}, rtts = [], kandidaten = [];
var $ = function (id) { return document.getElementById(id); };
function log(s) { $("log").textContent += s + "\n"; }
$("ort").textContent = location.href;

function neuePC() {
  pc = new RTCPeerConnection({ iceServers: [] });
  pc.oniceconnectionstatechange = function () { $("status").textContent = "ice:" + pc.iceConnectionState + " pc:" + pc.connectionState; };
  pc.onconnectionstatechange = pc.oniceconnectionstatechange;
  pc.ondatachannel = function (e) { kanal(e.channel); };
  return pc;
}
function kanal(k) {
  dc = k;
  k.onopen = function () { log("Kanal offen"); $("status").textContent += " KANAL OFFEN"; };
  k.onclose = function () { log("Kanal zu"); };
  k.onmessage = function (e) {
    var m = e.data;
    if (m.indexOf("ping:") === 0) { k.send("pong:" + m.slice(5)); return; }
    if (m.indexOf("pong:") === 0) { var t = pings[m.slice(5)]; rtts.push(performance.now() - t); return; }
    log("EMPFANGEN: " + m);
  };
}
function warteGathering() {
  return new Promise(function (res) {
    if (pc.iceGatheringState === "complete") return res();
    pc.addEventListener("icegatheringstatechange", function () { if (pc.iceGatheringState === "complete") res(); });
    setTimeout(res, 8000);
  });
}
// kurzer Code: nur die nötigen Felder
function kuerzen(sdp) {
  var l = sdp.split(/\r?\n/), o = { c: [] };
  l.forEach(function (z) {
    var m;
    if ((m = /^a=ice-ufrag:(.*)/.exec(z))) o.u = m[1];
    else if ((m = /^a=ice-pwd:(.*)/.exec(z))) o.p = m[1];
    else if ((m = /^a=fingerprint:sha-256 (.*)/.exec(z))) o.f = m[1].replace(/:/g, "");
    else if ((m = /^a=setup:(.*)/.exec(z))) o.s = m[1][0];
    else if ((m = /^a=candidate:(.*)/.exec(z)) && !/ TCP /.test(z)) o.c.push(m[1]);
  });
  return o.u + "|" + o.p + "|" + o.f + "|" + o.s + "|" + o.c.join(";");
}
function entkuerzen(code, typ) {
  var t = code.split("|"), f = t[2].match(/../g).join(":").toUpperCase();
  var s = { a: "active", p: "passive", A: "actpass" }[t[3]] || t[3];
  var z = ["v=0", "o=- 1 1 IN IP4 0.0.0.0", "s=-", "t=0 0", "a=group:BUNDLE 0",
    "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0", "a=mid:0",
    "a=ice-ufrag:" + t[0], "a=ice-pwd:" + t[1], "a=fingerprint:sha-256 " + f, "a=setup:" + s,
    "a=sctp-port:5000", "a=max-message-size:262144"];
  t[4].split(";").forEach(function (c) { if (c) z.push("a=candidate:" + c); });
  return z.join("\r\n") + "\r\n";
}
function kodieren(sdp) {
  if ($("fmt").value === "voll") return btoa(sdp);
  return btoa(kuerzen(sdp));
}
function dekodieren(code) {
  var s = atob(code.trim());
  return s.indexOf("v=0") === 0 ? s : entkuerzen(s);
}
function kurzSetup(sdp) { return sdp.replace(/a=setup:\w+/, "a=setup:actpass"); }

async function angebot() {
  neuePC(); kanal(pc.createDataChannel("spiel"));
  await pc.setLocalDescription(await pc.createOffer());
  await warteGathering();
  var sdp = pc.localDescription.sdp;
  $("angebot").value = kodieren(sdp);
  log("Angebot: " + $("angebot").value.length + " Zeichen (" + $("fmt").value + "), SDP voll " + sdp.length);
  log("Kandidaten:\n" + sdp.split(/\r?\n/).filter(function (z) { return /^a=candidate/.test(z); }).join("\n"));
}
async function antwort() {
  neuePC();
  var sdp = dekodieren($("angebotEin").value);
  await pc.setRemoteDescription({ type: "offer", sdp: sdp });
  await pc.setLocalDescription(await pc.createAnswer());
  await warteGathering();
  var a = pc.localDescription.sdp;
  $("antwort").value = kodieren(a);
  log("Antwort: " + $("antwort").value.length + " Zeichen (" + $("fmt").value + "), SDP voll " + a.length);
  log("Kandidaten:\n" + a.split(/\r?\n/).filter(function (z) { return /^a=candidate/.test(z); }).join("\n"));
}
async function uebernehmen() {
  await pc.setRemoteDescription({ type: "answer", sdp: dekodieren($("antwortEin").value) });
}
function senden() { dc.send($("text").value); log("GESENDET: " + $("text").value); }
async function ping() {
  rtts = [];
  for (var i = 0; i < 20; i++) {
    pings[i] = performance.now(); dc.send("ping:" + i);
    await new Promise(function (r) { setTimeout(r, 50); });
  }
  await new Promise(function (r) { setTimeout(r, 300); });
  var s = rtts.slice().sort(function (a, b) { return a - b; });
  var txt = "Ping n=" + s.length + " min=" + s[0].toFixed(2) + " med=" + s[s.length >> 1].toFixed(2) + " max=" + s[s.length - 1].toFixed(2) + " ms";
  log(txt); return txt;
}
$("bAngebot").onclick = angebot; $("bAntwort").onclick = antwort;
$("bUebernehmen").onclick = uebernehmen; $("bSenden").onclick = senden; $("bPing").onclick = ping;
