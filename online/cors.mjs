// CORS der Lobby (#84): Die Online-Einzeldatei (build/schulschluss-online.html) läuft auf der Lernplattform in einem
// Sandbox-iframe ohne allow-same-origin. Ihr Ursprung ist opak, der Browser schickt "Origin: null" und vor jedem POST mit
// content-type application/json eine Vorabfrage (OPTIONS). Freigegeben wird genau dieser Ursprung, nicht "*":
// Die Lobby kennt keine Cookies und keine Anmeldung (darum auch kein Allow-Credentials), es gibt also nichts zu schützen,
// was CORS schützen könnte. Die enge Liste hält nur fremde Webseiten davon ab, die Lobby der Schule nebenbei mitzubenutzen.
// Die Seite /schulschluss/ selbst und die Plattform (derselbe Server) brauchen keine Freigabe. Rate-Limit und Prüfungen
// gelten für jede Anfrage gleich (lobby.mjs).
export const URSPRUENGE = ["null"];

// Kopfzeilen für die Antwort auf ein POST (leer bis auf Vary, wenn der Ursprung nicht freigegeben ist).
export function corsKoepfe(origin) {
  return URSPRUENGE.includes(origin) ? { "access-control-allow-origin": origin, vary: "Origin" } : { vary: "Origin" };
}

// Dateien, die die Einzeldatei nachlädt (#114): Musik und Zusatzpakete. Nur sie bekommen die Freigabe für den Sandbox-Rahmen.
export const NACHLADBAR = /^\/(?:ton\/musik\/[a-z0-9_-]+\.mp3|paket\/[a-z0-9_-]+\.json)$/;

// Antwort auf die Vorabfrage (OPTIONS): Status und Kopfzeilen. Fremder Ursprung: 204 ohne Freigabe, der Browser bricht dann ab.
export function vorabfrage(origin) {
  const koepfe = corsKoepfe(origin);
  if (koepfe["access-control-allow-origin"]) {
    koepfe["access-control-allow-methods"] = "POST";
    koepfe["access-control-allow-headers"] = "content-type";
    koepfe["access-control-max-age"] = "600";
  }
  return { status: 204, koepfe };
}
