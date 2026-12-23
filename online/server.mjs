// Lokaler Server für das Online-Koop: liefert online/dist/ aus und beantwortet die Lobby unter /api/lobby.
// Ohne npm-Pakete (Node 24: node:http, node:sqlite). Lauscht nur auf dem eigenen Rechner (127.0.0.1), außer HOST ist gesetzt.
//   node online/server.mjs          PORT=8787 (Standard), HOST=127.0.0.1 (Standard), TRUST_PROXY=1 hinter nginx auf demselben Rechner
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { baue, dist } from "./build.mjs";
import { createDB } from "./sqlite.mjs";
import { lobby } from "./lobby.mjs";
import { oeffne } from "./zaehler.mjs";
import { corsKoepfe, vorabfrage, NACHLADBAR } from "./cors.mjs";

const types = {
  ".png": "image/png",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".json": "application/json; charset=utf-8",
};
const DATEI = /^\/(?:(?:grafik|ton|paket)\/(?:[A-Za-z0-9_-]+\/){0,3})?[A-Za-z0-9_-]+\.(?:html|css|js|png|svg|mp3|json)$/;

// env: zusätzliche Einstellungen für die Lobby (Tests: GRENZEN, jetzt)
export function erstelleServer(env = {}) {
  const DB = createDB();
  // Hinter einem Webserver auf demselben Rechner (TRUST_PROXY=1, z. B. nginx auf dem Schulserver) kommt jede Anfrage von 127.0.0.1;
  // dann zählt für das Rate-Limit die Adresse aus X-Real-IP, die nginx setzt. Von außen gesetzte Kopfzeilen zählen nicht.
  const lokal = (a) => a === "127.0.0.1" || a === "::1" || a === "::ffff:127.0.0.1";
  const quelle = (req) => {
    const a = req.socket.remoteAddress || "?";
    const echt = req.headers["x-real-ip"];
    return process.env.TRUST_PROXY === "1" && lokal(a) && typeof echt === "string" && echt.length <= 45 ? echt : a;
  };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      res.setHeader("Cache-Control", "no-store");
      if (url.pathname === "/api/lobby") {
        // CORS (#84): Vorabfrage und Freigabe nur für die Einzeldatei im Sandbox-iframe der Lernplattform (Origin: null), siehe cors.mjs
        if (req.method === "OPTIONS") {
          const v = vorabfrage(req.headers.origin);
          return res.writeHead(v.status, v.koepfe).end();
        }
        for (const [k, v] of Object.entries(corsKoepfe(req.headers.origin))) res.setHeader(k, v);
        if (req.method !== "POST") return res.writeHead(405, { Allow: "POST, OPTIONS" }).end();
        const parts = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 16384) return res.writeHead(413).end();
          parts.push(chunk);
        }
        const request = new Request(url, { method: "POST", headers: req.headers, body: Buffer.concat(parts) });
        // Die Adresse der Verbindung dient nur dem Rate-Limit im Arbeitsspeicher; sie wird nicht gespeichert und nicht protokolliert.
        const reply = await lobby(request, { ...env, DB }, quelle(req));
        res.writeHead(reply.status, Object.fromEntries(reply.headers));
        return res.end(await reply.text());
      }
      const file = url.pathname === "/" ? "/index.html" : url.pathname;
      if (!DATEI.test(file)) return res.writeHead(404).end();
      const data = await readFile(join(dist, file));
      if (NACHLADBAR.test(file)) {
        for (const [k, v] of Object.entries(corsKoepfe(req.headers.origin))) res.setHeader(k, v);
        if (/^[0-9a-f]{10}$/.test(url.searchParams.get("v") || "")) res.setHeader("Cache-Control", "public, max-age=31536000, immutable"); // mit Kennung des Inhalts: ändert sich nie
      }
      res.writeHead(200, { "Content-Type": types[extname(file)] });
      res.end(data);
    } catch (e) {
      res.writeHead(e.code === "ENOENT" ? 404 : 500).end();
    }
  });
  server.on("close", () => DB.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  baue();
  let ZAEHLER; // anonyme Zähler (#105); geht die Datei nicht auf, läuft das Spiel ohne
  try {
    ZAEHLER = oeffne(process.env.MESSUNG || undefined);
  } catch (e) {
    console.error("Mitzählen nicht möglich: " + e.message);
  }
  const server = erstelleServer({ ZAEHLER });
  server.listen(Number(process.env.PORT || 8787), process.env.HOST || "127.0.0.1", () => {
    console.log("Schulschluss auf http://" + server.address().address + ":" + server.address().port + "/");
  });
}
