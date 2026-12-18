import { lobby } from "./lobby.mjs";
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/lobby") return env.ASSETS.fetch(request);
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
    // Die Adresse dient nur dem Rate-Limit im Arbeitsspeicher; sie wird nicht gespeichert.
    return lobby(request, env, request.headers.get("cf-connecting-ip") || "?");
  },
};
