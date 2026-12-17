"use strict";
var pc = null, dc = null, pings = {}, rtts = [], zert = null, durchlauf = 0, offen = false, knopfAntwort = null;
var $ = function (id) { return document.getElementById(id); };
var schlaf = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function log(s) { $("log").textContent += s + "\n"; }
$("ort").textContent = location.href;

function neuePC(optionen) {
  var p = pc = new RTCPeerConnection(Object.assign({ iceServers: [] }, optionen || {}));
  var zeige = function () { if (p === pc) $("status").textContent = "ice:" + p.iceConnectionState + " pc:" + p.connectionState + (offen ? " KANAL OFFEN" : ""); };
  p.oniceconnectionstatechange = zeige; p.onconnectionstatechange = zeige;
  p.ondatachannel = function (e) { if (p === pc) kanal(e.channel); };
  return p;
}
function kanal(k) {
  dc = k;
  k.onopen = function () { if (k === dc) { offen = true; log("Kanal offen"); $("status").textContent += " KANAL OFFEN"; } };
  k.onclose = function () { if (k === dc) { offen = false; log("Kanal zu"); } };
  k.onmessage = function (e) {
    var m = e.data;
    if (m.indexOf("ping:") === 0) { k.send("pong:" + m.slice(5)); return; }
    if (m.indexOf("pong:") === 0) { rtts.push(performance.now() - pings[m.slice(5)]); return; }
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
function kandidatenZeilen(sdp) { return sdp.split(/\r?\n/).filter(function (z) { return /^a=candidate/.test(z); }).join("\n"); }
function kodieren(sdp) {
  if ($("fmt").value === "voll") return btoa(sdp);
  return btoa(Hilfen.kuerzen(sdp));
}
function dekodieren(code) { return Hilfen.dekodierenText(atob(code.trim())); }

async function angebot() {
  durchlauf++; offen = false;
  neuePC(); kanal(pc.createDataChannel("spiel"));
  await pc.setLocalDescription(await pc.createOffer());
  await warteGathering();
  var sdp = pc.localDescription.sdp;
  $("angebot").value = kodieren(sdp);
  log("Angebot: " + $("angebot").value.length + " Zeichen (" + $("fmt").value + "), SDP voll " + sdp.length);
  log("Kandidaten:\n" + kandidatenZeilen(sdp));
}
// Rechner B. Der Antwortcode wird sofort gezeigt (ohne Kandidaten, kurz). Der Antwortende
// startet seine Verbindung entweder wiederholt selbst (Wiederholen) oder auf Knopfdruck (Knopf).
async function antwort() {
  var mein = ++durchlauf; offen = false; knopfAntwort = null;
  var angebotSdp = dekodieren($("angebotEin").value), modus = $("modus").value;
  if (modus === "knopf") {
    neuePC();
    await pc.setRemoteDescription({ type: "offer", sdp: angebotSdp });
    knopfAntwort = await pc.createAnswer();
    $("antwort").value = kodieren(knopfAntwort.sdp);
    $("bStart").disabled = false;
    log("Antwort (Knopf): " + $("antwort").value.length + " Zeichen. Jetzt „3. Starten“ zeitgleich (max. 3 s) mit „4. Antwort übernehmen“ bei A.");
    return;
  }
  if (!zert) zert = await RTCPeerConnection.generateCertificate({ name: "ECDSA", namedCurve: "P-256" });
  var zg = null, versuche = 0;
  while (mein === durchlauf && !offen) {
    var alt = pc;
    neuePC({ certificates: [zert] });
    await pc.setRemoteDescription({ type: "offer", sdp: angebotSdp });
    var ans = await pc.createAnswer(), sdp = ans.sdp;
    if (!zg) {
      zg = Hilfen.zugang(sdp);
      $("antwort").value = kodieren(sdp);
      log("Antwort (Wiederholen): " + $("antwort").value.length + " Zeichen, ohne Kandidaten. Jederzeit einfügbar.");
    } else {
      sdp = Hilfen.ersetzeZugang(sdp, zg.ufrag, zg.pwd);
    }
    await pc.setLocalDescription({ type: "answer", sdp: sdp });
    versuche++;
    if (alt) alt.close();
    await schlaf(4000);
    if (versuche % 5 === 0) log("Wiederholen: Versuch " + versuche);
  }
  log("Wiederholen beendet nach " + versuche + " Versuchen");
}
async function starten() {
  if (!knopfAntwort) return;
  await pc.setLocalDescription(knopfAntwort); knopfAntwort = null; $("bStart").disabled = true;
  log("Gestartet (Knopf)");
}
async function uebernehmen() {
  await pc.setRemoteDescription({ type: "answer", sdp: dekodieren($("antwortEin").value) });
  log("Antwort übernommen");
}
function senden() { dc.send($("text").value); log("GESENDET: " + $("text").value); }
async function ping() {
  rtts = [];
  for (var i = 0; i < 100; i++) {
    pings[i] = performance.now(); dc.send("ping:" + i);
    await schlaf(50);
  }
  await schlaf(500);
  var s = Hilfen.statistik(rtts);
  var txt = s ? "n=" + s.n + " min=" + s.min.toFixed(2) + " Median=" + s.median.toFixed(2) + " Maximum=" + s.max.toFixed(2) + " ms" : "keine Antworten";
  $("pingErg").textContent = txt; log("Ping " + txt); return txt;
}
$("bAngebot").onclick = angebot; $("bAntwort").onclick = antwort; $("bStart").onclick = starten;
$("bUebernehmen").onclick = uebernehmen; $("bSenden").onclick = senden; $("bPing").onclick = ping;
