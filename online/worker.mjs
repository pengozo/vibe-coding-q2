import { lobby } from "./lobby.mjs";
import { corsKoepfe, vorabfrage } from "./cors.mjs";
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/lobby") return env.ASSETS.fetch(request);
    const origin = request.headers.get("origin");
    if (request.method === "OPTIONS") {
      const v = vorabfrage(origin); // CORS (#84), siehe cors.mjs
      return new Response(null, { status: v.status, headers: v.koepfe });
    }
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...corsKoepfe(origin) } });
    // Die Adresse dient nur dem Rate-Limit im Arbeitsspeicher; sie wird nicht gespeichert.
    const antwort = await lobby(request, env, request.headers.get("cf-connecting-ip") || "?");
    const koepfe = new Headers(antwort.headers);
    for (const [k, v] of Object.entries(corsKoepfe(origin))) koepfe.set(k, v);
    return new Response(antwort.body, { status: antwort.status, headers: koepfe });
  },
};
