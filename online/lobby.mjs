// Lobby des Online-Koops (#19): vermittelt zwei Plätze je Raum, den Start und – als Ersatzweg – die Eingabepakete.
// Läuft unverändert im lokalen Server (server.mjs, node:sqlite) und im Cloudflare-Worker (worker.mjs, D1).
// Absicherung: Obergrenze offener Räume, Rate-Limit je Quelle (nur im Arbeitsspeicher, die Adresse wird nirgends gespeichert),
// Aufräumen alter Räume bei jeder Aktion (höchstens alle 10 s), strenge Prüfung von Paket und Verbindungsaushandlung (SDP).
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const result = (data, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "private, no-store" } });
const error = (message, status = 400) => result({ message }, status);
const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => alphabet[v % 32]).join("");
const key = () => crypto.randomUUID();
const maxIdle = 35_000;
const info = "first,second,seed,started,lastHost,lastGuest,hostVer,hostFrei,guestVer,guestFrei,easy"; // easy (#83): 1 = Easy Mode, der Host bestimmt ihn

// Grenzen (für Tests über env.GRENZEN änderbar). Eine ganze Klasse kann hinter EINER Adresse sitzen (Schulnetz):
// darum sind die Grenzen je Quelle großzügig; sie halten nur Skripte auf, die die Lobby fluten.
export const GRENZEN = {
  raeume: 200, // so viele Räume dürfen gleichzeitig offen sein
  erstellenJeMinute: 30, // je Quelle
  beitretenJeMinute: 120, // je Quelle (bremst auch das Raten von Codes)
  anfragenJe10s: 6000, // je Quelle, alle Aktionen zusammen (Ersatzweg: ca. 13 Anfragen je Sekunde und Person)
};
const AUFRAEUMEN_MS = 10_000;
const zaehler = new Map(); // "art|quelle" -> [Beginn des Zeitfensters, Anzahl]; nur im Arbeitsspeicher
let aufgeraeumt = 0;
function erlaubt(art, quelle, max, ms, now) {
  if (zaehler.size > 20000) {
    for (const [k, v] of zaehler) if (Math.abs(now - v[0]) >= 60_000) zaehler.delete(k);
    if (zaehler.size > 20000) zaehler.clear();
  }
  const k = art + "|" + quelle;
  const z = zaehler.get(k);
  if (!z || now - z[0] >= ms || now < z[0]) {
    zaehler.set(k, [now, 1]);
    return max >= 1;
  }
  return ++z[1] <= max;
}

// Verbindungsaushandlung (SDP) nur für einen Datenkanal: Zeilenformat "x=…", druckbare ASCII-Zeichen, begrenzte Länge und Zeilenzahl,
// genau ein Medienabschnitt m=application, kein Ton, kein Bild.
const SDP_ZEILE = /^[abcmostv]=[\x20-\x7e]{1,300}$/;
export function signalGueltig(s) {
  if (typeof s !== "string" || s.length < 20 || s.length > 6000) return false;
  const zeilen = s.split(/\r?\n/);
  if (zeilen[zeilen.length - 1] === "") zeilen.pop();
  if (zeilen.length < 5 || zeilen.length > 100 || zeilen[0] !== "v=0" || !zeilen.every((z) => SDP_ZEILE.test(z))) return false;
  const medien = zeilen.filter((z) => z.startsWith("m="));
  return medien.length === 1 && /^m=application \d{1,5} [A-Za-z/]{3,20} [a-z0-9-]{1,30}$/.test(medien[0]);
}
// Spielversion (#19): Build-Kennung, acht Hexzeichen; Freischaltungen: höchstens 40 Typ-Namen. Beides ist kein Personenbezug.
// Gespeichert wird die Liste als Text "typ,typ"; fehlt die Angabe (alter Client), ist sie null.
export const VERSION = /^[0-9A-F]{8}$/;
const TYP = /^[A-Za-z0-9_]{1,30}$/;
export function freiGueltig(f) {
  return Array.isArray(f) && f.length <= 40 && f.every((t) => typeof t === "string" && TYP.test(t)) && new Set(f).size === f.length;
}
function angaben(ver, frei) {
  if (ver !== undefined && !(typeof ver === "string" && VERSION.test(ver))) return null;
  if (frei !== undefined && !freiGueltig(frei)) return null;
  return { ver: ver ?? null, frei: frei === undefined ? null : frei.join(",") };
}
const ganz = (v, bis) => Number.isInteger(v) && v >= 0 && v <= bis;
function packetValid(p) {
  return (
    p &&
    typeof p === "object" &&
    ganz(p.from, 1e9) &&
    (p.ack === undefined || ganz(p.ack, 1e9)) &&
    (p.sum === undefined || (Array.isArray(p.sum) && p.sum.length === 2 && ganz(p.sum[0], 1e9) && ganz(p.sum[1], 4294967295))) &&
    (p.signal === undefined || signalGueltig(p.signal)) &&
    Array.isArray(p.moves) &&
    p.moves.length <= 128 &&
    p.moves.every(
      (m) =>
        Array.isArray(m) &&
        m.length === 4 &&
        m.every(Number.isInteger) &&
        m[0] >= 0 &&
        m[0] <= 2047 &&
        m[1] >= 0 &&
        m[1] <= 3 &&
        m[2] >= -32768 &&
        m[2] <= 32767 &&
        m[3] >= -32768 &&
        m[3] <= 32767,
    )
  );
}
// quelle: woher die Anfrage kommt (Worker: Adresse laut Cloudflare, lokaler Server: Adresse der Verbindung). Dient nur dem Rate-Limit.
export async function lobby(request, env, quelle = "?") {
  if (!request.headers.get("content-type")?.includes("application/json")) return error("Ungültiges Format.");
  if (Number(request.headers.get("content-length")) > 16384) return error("Zu viele Daten.");
  const raw = await request.text();
  if (raw.length > 16384) return error("Zu viele Daten.");
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return error("Ungültige Anfrage.");
  }
  const { action, code, token, role, skin, packet, ver, frei, easy } = data || {};
  const db = env.DB;
  if (!db) return error("Lobby nicht verfügbar.", 503);
  const now = env.jetzt ? env.jetzt() : Date.now();
  const grenzen = { ...GRENZEN, ...env.GRENZEN };
  const zuViele = () => error("Zu viele Anfragen. Bitte kurz warten.", 429);
  if (!erlaubt("alle", quelle, grenzen.anfragenJe10s, 10_000, now)) return zuViele();
  if (action === "create" && !erlaubt("create", quelle, grenzen.erstellenJeMinute, 60_000, now)) return zuViele();
  if (action === "join" && !erlaubt("join", quelle, grenzen.beitretenJeMinute, 60_000, now)) return zuViele();
  // Alte Räume entfernen: bei jeder Aktion (auch sync), aber höchstens alle 10 s; beim Erstellen immer.
  if (action === "create" || Math.abs(now - aufgeraeumt) >= AUFRAEUMEN_MS) {
    aufgeraeumt = now;
    await db
      .prepare("DELETE FROM rooms WHERE touched < ?")
      .bind(now - maxIdle)
      .run();
  }
  if (action === "create" || action === "join") {
    if (!Number.isInteger(skin) || skin < 1 || skin > 6) return error("Bitte wähle eine Figur.");
    const angabe = angaben(ver, frei);
    if (!angabe) return error("Ungültige Angaben zur Spielversion.");
    if (easy !== undefined && typeof easy !== "boolean") return error("Ungültige Angabe zum Modus."); // #83: nur true/false; beim Beitreten zählt sie nicht
    const secret = key();
    if (action === "create") {
      const offen = await db.prepare("SELECT COUNT(*) AS n FROM rooms WHERE touched >= ?").bind(now - maxIdle).first();
      if (offen && offen.n >= grenzen.raeume)
        return error("Zurzeit sind zu viele Lobbys offen. Bitte gleich noch einmal versuchen.", 503);
      for (let i = 0; i < 4; i++) {
        const id = fresh(),
          seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
        const row = await db
          .prepare(
            "INSERT OR IGNORE INTO rooms (code,host,first,seed,touched,lastHost,hostVer,hostFrei,easy) VALUES (?,?,?,?,?,?,?,?,?) RETURNING " +
              info,
          )
          .bind(id, secret, skin, seed, now, now, angabe.ver, angabe.frei, easy === true ? 1 : 0)
          .first();
        if (row) return result({ ...row, code: id, token: secret, role: 0 });
      }
      return error("Bitte noch einmal versuchen.", 503);
    }
    if (typeof code !== "string" || !/^[A-Z2-9]{6}$/.test(code))
      return error("Gib den sechsstelligen Code ein.");
    const row = await db
      .prepare(
        "UPDATE rooms SET guest=?,second=?,lastGuest=?,touched=?,guestVer=?,guestFrei=? WHERE code=? AND started=0 AND (guest IS NULL OR lastGuest<?) AND lastHost>=? RETURNING " +
          info,
      )
      .bind(secret, skin, now, now, angabe.ver, angabe.frei, code, now - maxIdle, now - maxIdle)
      .first();
    if (!row) return error("Lobby nicht gefunden, abgelaufen oder bereits voll.", 409);
    return result({ ...row, code, token: secret, role: 1 });
  }
  if (
    typeof code !== "string" ||
    code.length !== 6 ||
    typeof token !== "string" ||
    token.length !== 36 ||
    ![0, 1].includes(role)
  )
    return error("Ungültiger Zugang.", 403);
  const col = role === 0 ? "host" : "guest",
    time = role === 0 ? "lastHost" : "lastGuest";
  if (action === "leave") {
    await db
      .prepare("DELETE FROM rooms WHERE code=? AND " + col + "=? AND (started=1 OR host=?)")
      .bind(code, token, token)
      .run();
    if (role === 1)
      await db
        .prepare(
          "UPDATE rooms SET guest=NULL,second=NULL,lastGuest=0,b=NULL,guestVer=NULL,guestFrei=NULL WHERE code=? AND guest=? AND started=0",
        )
        .bind(code, token)
        .run();
    return result({ ok: true });
  }
  if (action !== "sync" && action !== "start") return error("Unbekannte Aktion.");
  if (action === "start" && packet != null) return error("Start ohne Eingaben senden.");
  let update = "",
    condition = "";
  const vals = [now, now];
  if (action === "start") {
    if (role !== 0) return error("Nur der Host kann starten.", 403);
    // Verschiedene Spielversionen: kein Start (die Clients zeigen es schon vorher an; das hier schützt vor verfälschten Clients).
    const raum = await db.prepare("SELECT hostVer,guestVer FROM rooms WHERE code=? AND host=?").bind(code, token).first();
    if (raum && raum.hostVer !== raum.guestVer) return error("Die Spielversionen sind verschieden. Beide Seite neu laden (Strg+F5).", 409);
    update = ",started=1";
    condition = " AND guest IS NOT NULL AND lastGuest>=?";
  }
  if (packet != null) {
    if (!packetValid(packet)) return error("Ungültige Eingaben.");
    condition = " AND started=1";
    update += role === 0 ? ",a=?" : ",b=?";
    vals.push(
      JSON.stringify({ from: packet.from, ack: packet.ack, moves: packet.moves, signal: packet.signal, sum: packet.sum }),
    );
  }
  vals.push(code, token, now - maxIdle);
  if (action === "start") vals.push(now - maxIdle);
  const other = role === 0 ? "b" : "a";
  const sql =
    "UPDATE rooms SET touched=?," +
    time +
    "=?" +
    update +
    " WHERE code=? AND " +
    col +
    "=? AND " +
    time +
    ">=?" +
    condition +
    " RETURNING " +
    info +
    "," +
    other +
    " AS peer";
  const row = await db
    .prepare(sql)
    .bind(...vals)
    .first();
  if (!row) return error("Diese Lobby ist nicht mehr aktiv.", 410);
  const last = Number(role ? row.lastHost : row.lastGuest);
  if ((role || row.started) && now - last > maxIdle)
    return error("Die andere Person hat die Verbindung verloren.", 410);
  return result({
    ...row,
    second: !role && now - last > maxIdle ? null : row.second,
    age: last ? Math.max(0, now - last) : 0,
  });
}
