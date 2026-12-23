// Lobby des Online-Koops (#19, #98): vermittelt bis zu vier Plätze je Raum, den Start und – als Ersatzweg – die Eingabepakete.
// Jede Person stellt je Runde EINE Anfrage: Sie legt ihr Paket für alle ab und bekommt die Pakete aller anderen. Die Zahl der Anfragen hängt also nicht
// davon ab, wie viele mitspielen. Platznummer (role): Stelle in der Liste der Plätze; Platz 0 ist der Host. Ab dem Start bleibt sie fest.
//
// Aussteigen (#98): Die Lobby ist die eine Stelle, die festlegt, wer weg ist und ab welchem Schritt (docs/adr/0001-koop-jeder-mit-jedem.md):
//   weg      Die Person hat verlassen, meldet sich nicht mehr (WEG_MS) oder die anderen warten nachweislich auf sie (klage).
//   haben    Jeder, der noch da ist, meldet, wie viele Schritte der Person er bekommen hat (und nimmt ab da keine mehr an).
//   schluss  Haben es alle gemeldet, gilt die kleinste Zahl: So viele Schritte hat jeder. Sie steht ab dann fest.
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
export const PLAETZE = 4;
const WEG_MS = 15_000; // im Spiel: so lange kein Lebenszeichen, dann ist die Person weg
const LUECKE_MS = 5_000; // eine längere Pause zwischen zwei Anfragen zählt als Unterbrechung (dann darf man selbst niemanden für weg erklären)
const STEHT_MS = 6_000; // eine Klage zählt nur, wenn die Eingaben der Person so lange stillstehen

// Grenzen (für Tests über env.GRENZEN änderbar). Eine ganze Klasse kann hinter EINER Adresse sitzen (Schulnetz):
// darum sind die Grenzen je Quelle großzügig; sie halten nur Skripte auf, die die Lobby fluten.
export const GRENZEN = {
  raeume: 200, // so viele Räume dürfen gleichzeitig offen sein
  erstellenJeMinute: 30, // je Quelle
  beitretenJeMinute: 120, // je Quelle (bremst auch das Raten von Codes)
  laeufeJeMinute: 120, // je Quelle: gemeldete Laufenden (#105)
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
    (p.acks === undefined || (Array.isArray(p.acks) && p.acks.length <= PLAETZE && p.acks.every((v) => ganz(v, 1e9)))) &&
    (p.aus === undefined || ganz(p.aus, 2 ** PLAETZE - 1)) &&
    (p.sum === undefined || (Array.isArray(p.sum) && p.sum.length === 2 && ganz(p.sum[0], 1e9) && ganz(p.sum[1], 4294967295))) &&
    (p.signale === undefined || (Array.isArray(p.signale) && p.signale.length <= PLAETZE && p.signale.every((s) => s === null || signalGueltig(s)))) &&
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
  const art = request.headers.get("content-type") || "";
  if (!art.includes("application/json") && !art.startsWith("text/plain")) return error("Ungültiges Format.");
  if (Number(request.headers.get("content-length")) > 16384) return error("Zu viele Daten.");
  const raw = await request.text();
  if (raw.length > 16384) return error("Zu viele Daten.");
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return error("Ungültige Anfrage.");
  }
  const { action, code, token, skin, packet, ver, frei, easy, haben, klage, plaetze } = data || {};
  // Nur das Abmelden darf als text/plain kommen: ohne Vorabfrage (CORS), damit es auch beim Schließen der Seite noch ankommt. Es braucht den geheimen Zugang.
  if (!art.includes("application/json") && action !== "leave") return error("Ungültiges Format.");
  // Anonym mitzählen (#105, zaehler.mjs): nur Summen; ohne Zähler (Worker, Tests) passiert nichts. Die Quelle bremst nur, sie wird nicht gespeichert.
  if (action === "lauf") {
    const jetzt = env.jetzt ? env.jetzt() : Date.now();
    if (!erlaubt("lauf", quelle, { ...GRENZEN, ...env.GRENZEN }.laeufeJeMinute, 60_000, jetzt)) return error("Zu viele Anfragen. Bitte kurz warten.", 429);
    return result({ ok: !!env.ZAEHLER && env.ZAEHLER.zaehle(data.lauf, jetzt) });
  }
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
    await db.prepare("DELETE FROM rooms WHERE touched < ?").bind(now - maxIdle).run();
    await db.prepare("DELETE FROM plaetze WHERE NOT EXISTS (SELECT 1 FROM rooms r WHERE r.code = plaetze.code)").bind().run();
  }
  if (action === "create" || action === "join") {
    if (!Number.isInteger(skin) || skin < 1 || skin > 7) return error("Bitte wähle eine Figur.");
    const angabe = angaben(ver, frei);
    if (!angabe) return error("Ungültige Angaben zur Spielversion.");
    if (easy !== undefined && typeof easy !== "boolean") return error("Ungültige Angabe zum Modus."); // #83: nur true/false; beim Beitreten zählt sie nicht
    // Seiten von vor #98 kennen nur zwei Plätze und verstehen die Antwort nicht.
    if (plaetze !== PLAETZE) return error("Es gibt eine neue Version des Spiels. Bitte die Seite neu laden (Strg+F5).", 409);
    const secret = key();
    if (action === "create") {
      const offen = await db.prepare("SELECT COUNT(*) AS n FROM rooms WHERE touched >= ?").bind(now - maxIdle).first();
      if (offen && offen.n >= grenzen.raeume)
        return error("Zurzeit sind zu viele Lobbys offen. Bitte gleich noch einmal versuchen.", 503);
      for (let i = 0; i < 4; i++) {
        const id = fresh(),
          seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
        const row = await db
          .prepare("INSERT OR IGNORE INTO rooms (code,seed,touched,easy) VALUES (?,?,?,?) RETURNING code")
          .bind(id, seed, now, easy === true ? 1 : 0)
          .first();
        if (!row) continue;
        await db
          .prepare("INSERT INTO plaetze (code,nr,token,figur,ver,frei,zuletzt,seit) VALUES (?,0,?,?,?,?,?,?)")
          .bind(id, secret, skin, angabe.ver, angabe.frei, now, now)
          .run();
        const { raum, sitze } = await lies(db, id);
        return result({ ...antwort(raum, sitze, secret), code: id, token: secret });
      }
      return error("Bitte noch einmal versuchen.", 503);
    }
    if (typeof code !== "string" || !/^[A-Z2-9]{6}$/.test(code)) return error("Gib den sechsstelligen Code ein.");
    const da = await raeume(db, code, now); // räumt Plätze ohne Lebenszeichen, bevor nach einem freien gesucht wird
    if (!da.raum) return error("Lobby nicht gefunden oder abgelaufen.", 409);
    if (da.raum.started) return error("Das Spiel in dieser Lobby läuft schon.", 409);
    // Der niedrigste freie Platz; in einer einzigen Abfrage, damit zwei gleichzeitige Beitritte nicht denselben bekommen.
    const row = await db
      .prepare(
        "INSERT OR IGNORE INTO plaetze (code,nr,token,figur,ver,frei,zuletzt,seit) SELECT ?,f.nr,?,?,?,?,?,? FROM (SELECT 1 AS nr UNION ALL SELECT 2 UNION ALL SELECT 3) f" +
          " WHERE EXISTS (SELECT 1 FROM rooms WHERE code=? AND started=0) AND NOT EXISTS (SELECT 1 FROM plaetze p WHERE p.code=? AND p.nr=f.nr) ORDER BY f.nr LIMIT 1 RETURNING nr",
      )
      .bind(code, secret, skin, angabe.ver, angabe.frei, now, now, code, code)
      .first();
    const { raum, sitze } = await lies(db, code);
    if (!row) return error(raum?.started ? "Das Spiel in dieser Lobby läuft schon." : "Diese Lobby ist voll (" + PLAETZE + " Personen).", 409);
    return result({ ...antwort(raum, sitze, secret), code, token: secret });
  }
  if (typeof code !== "string" || code.length !== 6 || typeof token !== "string" || token.length !== 36) return error("Ungültiger Zugang.", 403);
  if (action === "leave") {
    const { raum, sitze } = await lies(db, code);
    const ich = sitze.find((s) => s.token === token);
    if (!raum || !ich) return result({ ok: true });
    if (raum.started) await db.prepare("UPDATE plaetze SET weg=1 WHERE code=? AND token=?").bind(code, token).run();
    else await db.prepare("DELETE FROM plaetze WHERE code=? AND token=?").bind(code, token).run();
    // Vor dem Start löst der Host die Lobby auf; im Spiel verschwindet der Raum mit der letzten Person.
    if (raum.started ? sitze.every((s) => s === ich || s.weg) : ich.nr === 0) await loesche(db, code);
    return result({ ok: true });
  }
  if (action !== "sync" && action !== "start") return error("Unbekannte Aktion.");
  if (action === "start" && packet != null) return error("Start ohne Eingaben senden.");
  if (packet != null && !packetValid(packet)) return error("Ungültige Eingaben.");
  if (haben !== undefined && !(Array.isArray(haben) && haben.length <= PLAETZE && haben.every((v) => v === null || ganz(v, 1e9)))) return error("Ungültige Eingaben.");
  if (klage !== undefined && !ganz(klage, 2 ** PLAETZE - 1)) return error("Ungültige Eingaben.");
  // Lebenszeichen und Paket. Ein Paket zählt nur im laufenden Spiel.
  const stand = packet != null ? packet.from + packet.moves.length : 0;
  const ich = await db
    .prepare(
      "UPDATE plaetze SET seit=CASE WHEN zuletzt<? THEN ? ELSE seit END,zuletzt=?" +
        (packet != null ? ",standAm=CASE WHEN stand<? THEN ? ELSE standAm END,stand=MAX(stand,?),paket=?" : "") +
        (haben !== undefined ? ",haben=?" : "") +
        " WHERE code=? AND token=? AND weg=0 AND zuletzt>=?" +
        (packet != null ? " AND EXISTS (SELECT 1 FROM rooms r WHERE r.code=plaetze.code AND r.started=1)" : "") +
        " RETURNING nr,seit",
    )
    .bind(
      ...[now - LUECKE_MS, now, now],
      ...(packet != null
        ? [stand, now, stand, JSON.stringify({ from: packet.from, acks: packet.acks, moves: packet.moves, signale: packet.signale, sum: packet.sum, aus: packet.aus })]
        : []),
      ...(haben !== undefined ? [JSON.stringify(haben)] : []),
      ...[code, token, now - maxIdle],
    )
    .first();
  if (!ich) {
    const alt = await db.prepare("SELECT weg FROM plaetze WHERE code=? AND token=?").bind(code, token).first();
    return alt && alt.weg
      ? result({ message: "Du warst zu lange nicht erreichbar. Die anderen spielen ohne dich weiter.", weg: true }, 410)
      : error("Diese Lobby ist nicht mehr aktiv.", 410);
  }
  let { raum, sitze } = await raeume(db, code, now);
  if (!raum) return error("Der Host hat die Lobby verlassen.", 410);
  if (now - raum.touched >= LUECKE_MS) await db.prepare("UPDATE rooms SET touched=? WHERE code=?").bind(now, code).run();
  if (action === "start" && !raum.started) {
    if (ich.nr !== 0) return error("Nur der Host kann starten.", 403);
    if (sitze.length < 2) return error("Es ist noch niemand beigetreten.", 409);
    // Verschiedene Spielversionen: kein Start (die Clients zeigen es schon vorher an; das hier schützt vor verfälschten Clients).
    if (sitze.some((s) => s.ver !== sitze[0].ver)) return error("Die Spielversionen sind verschieden. Alle Seiten neu laden (Strg+F5).", 409);
    await db.prepare("UPDATE plaetze SET standAm=? WHERE code=?").bind(now, code).run();
    await db.prepare("UPDATE rooms SET started=1 WHERE code=?").bind(code).run();
    ({ raum, sitze } = await lies(db, code)); // ab jetzt kommt niemand mehr dazu
  }
  if (raum.started && (await ausstiege(db, code, sitze, ich, klage || 0, now))) ({ raum, sitze } = await lies(db, code));
  return result(antwort(raum, sitze, token, packet != null));
}

async function lies(db, code) {
  const raum = await db.prepare("SELECT seed,started,easy,touched FROM rooms WHERE code=?").bind(code).first();
  const { results } = await db.prepare("SELECT nr,token,figur,ver,frei,zuletzt,standAm,weg,schluss,haben,paket FROM plaetze WHERE code=? ORDER BY nr").bind(code).all();
  return { raum: raum && results.length > 0 ? raum : null, sitze: results };
}
async function loesche(db, code) {
  await db.prepare("DELETE FROM rooms WHERE code=?").bind(code).run();
  await db.prepare("DELETE FROM plaetze WHERE code=?").bind(code).run();
}
// Vor dem Start: Plätze ohne Lebenszeichen freigeben; ist der Host weg, gibt es die Lobby nicht mehr. Im Spiel bleiben alle Plätze stehen.
async function raeume(db, code, now) {
  const { raum, sitze } = await lies(db, code);
  if (!raum || raum.started || sitze.every((s) => s.zuletzt >= now - maxIdle)) return { raum: raum && (raum.started || sitze[0].nr === 0) ? raum : null, sitze };
  if (sitze[0].nr !== 0 || sitze[0].zuletzt < now - maxIdle) {
    await loesche(db, code);
    return { raum: null, sitze: [] };
  }
  await db.prepare("DELETE FROM plaetze WHERE code=? AND zuletzt<?").bind(code, now - maxIdle).run();
  return lies(db, code);
}
// Im Spiel: Wer ist weg, und ab welchem Schritt? Liefert true, wenn sich etwas geändert hat. ich: { nr, seit } der anfragenden Person.
async function ausstiege(db, code, sitze, ich, klage, now) {
  let neu = false;
  for (const [k, s] of sitze.entries()) {
    if (s.weg || s.nr === ich.nr) continue;
    const stumm = s.zuletzt < now - WEG_MS && ich.seit <= now - WEG_MS; // nur wer selbst durchgehend da war, kann das beurteilen (sonst fiele nach einer Netzstörung jeder heraus)
    const haengt = (klage & (1 << k)) !== 0 && s.standAm < now - STEHT_MS && ich.seit <= now - STEHT_MS - 2000;
    if (!stumm && !haengt) continue;
    await db.prepare("UPDATE plaetze SET weg=1 WHERE code=? AND nr=?").bind(code, s.nr).run();
    s.weg = 1;
    neu = true;
  }
  const uebrig = sitze.filter((s) => !s.weg).map((s) => (s.haben ? JSON.parse(s.haben) : []));
  for (const [k, s] of sitze.entries()) {
    if (!s.weg || s.schluss !== null || !uebrig.every((h) => Number.isInteger(h[k]))) continue;
    await db.prepare("UPDATE plaetze SET schluss=? WHERE code=? AND nr=? AND schluss IS NULL").bind(Math.min(...uebrig.map((h) => h[k])), code, s.nr).run();
    neu = true;
  }
  return neu;
}
// Was eine Person sieht: alle Plätze (ohne Geheimnisse) und, im Spiel, die jüngsten Pakete der anderen. Version und Freischaltungen nur, solange sie gebraucht werden.
function antwort(raum, sitze, token, nurSpiel = false) {
  const role = sitze.findIndex((s) => s.token === token);
  return {
    role,
    seed: raum.seed,
    started: raum.started,
    easy: raum.easy, // #83: 1 = Easy Mode, der Host bestimmt ihn
    spieler: sitze.map((s) => (nurSpiel ? { weg: s.weg, schluss: s.schluss } : { figur: s.figur, ver: s.ver, frei: s.frei, weg: s.weg, schluss: s.schluss })),
    ...(raum.started ? { pakete: sitze.map((s, k) => (k === role || s.weg ? null : s.paket)) } : {}),
  };
}
