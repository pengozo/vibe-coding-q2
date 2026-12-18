const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const result = (data, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "private, no-store" } });
const error = (message, status = 400) => result({ message }, status);
const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => alphabet[v % 32]).join("");
const key = () => crypto.randomUUID();
const maxIdle = 35_000;
const info = "first,second,seed,started,lastHost,lastGuest";
function packetValid(p) {
  return (
    p &&
    Number.isInteger(p.from) &&
    p.from >= 0 &&
    p.from <= 1e9 &&
    (p.ack === undefined || (Number.isInteger(p.ack) && p.ack >= 0 && p.ack <= 1e9)) &&
    (p.signal === undefined ||
      (typeof p.signal === "string" && p.signal.length < 8000 && p.signal.startsWith("v=0"))) &&
    Array.isArray(p.moves) &&
    p.moves.length <= 128 &&
    p.moves.every(
      (m) =>
        Array.isArray(m) &&
        m.length === 4 &&
        m.every(Number.isInteger) &&
        m[0] >= 0 &&
        m[0] <= 255 &&
        m[1] >= 0 &&
        m[1] <= 3 &&
        Math.abs(m[2]) <= 32768 &&
        Math.abs(m[3]) <= 32768,
    )
  );
}
export async function lobby(request, env) {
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
  const { action, code, token, role, skin, packet } = data || {};
  const db = env.DB;
  if (!db) return error("Lobby nicht verfügbar.", 503);
  const now = Date.now();
  if (action === "create" || action === "join") {
    if (!Number.isInteger(skin) || skin < 1 || skin > 5) return error("Bitte wähle eine Figur.");
    const secret = key();
    if (action === "create") {
      await db
        .prepare("DELETE FROM rooms WHERE touched < ?")
        .bind(now - maxIdle)
        .run();
      for (let i = 0; i < 4; i++) {
        const id = fresh(),
          seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
        const row = await db
          .prepare(
            "INSERT OR IGNORE INTO rooms (code,host,first,seed,touched,lastHost) VALUES (?,?,?,?,?,?) RETURNING " +
              info,
          )
          .bind(id, secret, skin, seed, now, now)
          .first();
        if (row) return result({ ...row, code: id, token: secret, role: 0 });
      }
      return error("Bitte noch einmal versuchen.", 503);
    }
    if (typeof code !== "string" || !/^[A-Z2-9]{6}$/.test(code))
      return error("Gib den sechsstelligen Code ein.");
    const row = await db
      .prepare(
        "UPDATE rooms SET guest=?,second=?,lastGuest=?,touched=? WHERE code=? AND started=0 AND (guest IS NULL OR lastGuest<?) AND lastHost>=? RETURNING " +
          info,
      )
      .bind(secret, skin, now, now, code, now - maxIdle, now - maxIdle)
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
          "UPDATE rooms SET guest=NULL,second=NULL,lastGuest=0,b=NULL WHERE code=? AND guest=? AND started=0",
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
    update = ",started=1";
    condition = " AND guest IS NOT NULL AND lastGuest>=?";
  }
  if (packet != null) {
    if (!packetValid(packet)) return error("Ungültige Eingaben.");
    condition = " AND started=1";
    update += role === 0 ? ",a=?" : ",b=?";
    vals.push(
      JSON.stringify({ from: packet.from, ack: packet.ack, moves: packet.moves, signal: packet.signal }),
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
