// Anonym mitzählen (#105), Seite des Browsers: Was wird am Ende eines Laufs gemeldet? Nur Spielwerte: wo, wie und womit er endet.
// Kein Name, keine Kennung, kein Lobby-Code, kein Seed, keine Uhrzeit. Abschaltbar in den Einstellungen („Mitzählen“).
const Messung = (function () {
  // Ort des Endes: Endgegner mit Phase ("turmuhr:mitternacht"), Raumereignis ("ereignis:hitzefrei") oder Raumart ("normal")
  function ort(z) {
    const boss = z.gegner.find((g) => Kern.GEGNERTYPEN[g.typ].endgegner);
    if (boss) return boss.typ + ":" + (boss.phase || "start");
    if (z.ereignis) return "ereignis:" + z.ereignis.art;
    return (z.stockwerk.raeume[z.stockwerk.aktuell] || {}).typ || "normal";
  }
  // Bericht beim Übergang in das Ende eines Laufs, sonst null (auch im Boss Rush: dort zählt nichts)
  function bericht(vorher, z, ver) {
    const ende = (p) => p === "vorbei" || p === "sieg";
    if (!ende(z.phase) || ende(vorher.phase) || z.bossRush || vorher.bossRush) return null;
    return { ver, modus: z.modus === "easy" ? "easy" : "normal", personen: z.spieler.length, schule: z.schule || 0, ebene: z.ebene || 0, ort: ort(z), ausgang: z.phase,
             figur: z.spieler.length === 1 ? z.spieler[0].figur || 0 : 0, sekunden: Math.round(z.statistik.ticks / Kern.TICKS_PRO_SEKUNDE), stufe: Math.max(...z.spieler.map((s) => s.stufe || 1)) };
  }
  return { ort, bericht };
})();
if (typeof module !== "undefined") module.exports = Messung;
