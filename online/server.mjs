import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { dist } from "./build.mjs";
import { createDB } from "./sqlite.mjs";
import { lobby } from "./lobby.mjs";

const DB = createDB();
const types = {
  ".png": "image/png",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    res.setHeader("Cache-Control", "no-store");
    if (url.pathname === "/api/lobby") {
      if (req.method !== "POST") return res.writeHead(405, { Allow: "POST" }).end();
      const parts = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16384) return res.writeHead(413).end();
        parts.push(chunk);
      }
      const request = new Request(url, { method: "POST", headers: req.headers, body: Buffer.concat(parts) });
      const reply = await lobby(request, { DB });
      res.writeHead(reply.status, Object.fromEntries(reply.headers));
      return res.end(await reply.text());
    }
    const file = url.pathname === "/" ? "/index.html" : url.pathname;
    if (!/^\/(?:grafik\/figuren\/)?[a-z0-9-]+\.(html|css|js|png|svg)$/.test(file))
      return res.writeHead(404).end();
    const data = await readFile(join(dist, file));
    res.writeHead(200, { "Content-Type": types[extname(file)] });
    res.end(data);
  } catch (e) {
    res.writeHead(e.code === "ENOENT" ? 404 : 500).end();
  }
});
server.listen(Number(process.env.PORT || 8787), "127.0.0.1", () => {
  console.log("Schulschluss auf http://127.0.0.1:" + server.address().port + "/");
});
