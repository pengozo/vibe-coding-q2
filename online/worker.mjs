import { lobby } from "./lobby.mjs";
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/lobby") return env.ASSETS.fetch(request);
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
    return lobby(request, env);
  },
};
