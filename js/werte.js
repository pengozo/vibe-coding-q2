// Werte: berechnet für die Werte-Übersicht (Tab, #41) aus einer Figur und den Datensätzen des Kerns, was angezeigt wird.
// Reine Funktionen, nichts doppelt gepflegt: Schaden und Abklingzeiten werden am Kern selbst abgelesen (ein echter Wurf und ein echter
// Schlag in einem Mini-Raum), Namen und Wirkungen stehen in GEGENSTAENDE und FAEHIGKEITEN, Startwerte kommen aus Kern.neuesSpiel.
const Werte = (function () {
  const K = typeof Kern !== "undefined" ? Kern : require("./kern.js");
  const RAUM = ["#######", "#.....#", "#.S...#", "#.....#", "#######"]; // Messraum: Start (2.5, 2.5)
  const messzustand = K.neuesSpiel(1, { raum: RAUM, phase: "spiel", freigeschaltet: [] });
  const merk = {};

  // Misst am Kern: Schaden und Abklingzeit (Ticks) von Wurf und Schlag für diese Werte der Figur.
  function messe(s) {
    const schluessel = [s.wurfSchaden, s.schlagSchaden, s.abklingWurf, s.rausch > 0 ? 1 : 0].join("|");
    if (merk[schluessel]) return merk[schluessel];
    const figur = { ...messzustand.spieler[0], wurfSchaden: s.wurfSchaden, schlagSchaden: s.schlagSchaden, abklingWurf: s.abklingWurf,
                    herzen: 99, herzenMax: 99, rausch: s.rausch > 0 ? 100000 : 0 };
    const basis = { ...messzustand, ruhe: 100000, spieler: [figur], gegner: [] };
    const wurf = K.tick(basis, [{ werfen: true, ziel: { x: 6, y: 2.5 } }]);
    const ziel = { id: 0, typ: "vokabelheft", x: figur.x + 0.9, y: figur.y, leben: 100000, blinken: 0 };
    const schlag = K.tick({ ...basis, gegner: [ziel] }, [{ schlagen: true, ziel: { x: 6, y: 2.5 } }]);
    const getroffen = schlag.gegner[0] ? 100000 - schlag.gegner[0].leben : 0;
    const plus = s.rausch > 0 ? K.RAUSCH.schadenPlus : 0;
    return (merk[schluessel] = {
      wurfSchaden: wurf.geschosse[0] ? wurf.geschosse[0].schaden : s.wurfSchaden + plus,
      wurfAbkling: wurf.spieler[0].abklingzeitWurf,
      schlagSchaden: getroffen > 0 ? getroffen : s.schlagSchaden + plus,
      schlagAbkling: schlag.spieler[0].abklingzeitSchlag,
    });
  }

  const rund = (n) => Math.round(n * 100) / 100;
  const proSek = (abkling) => (abkling > 0 ? K.TICKS_PRO_SEKUNDE / abkling : 0);

  function kernwerte(s) {
    const m = messe(s);
    const wuerfeProSek = proSek(m.wurfAbkling);
    const schlaegeProSek = proSek(m.schlagAbkling);
    return { stufe: s.stufe, herzenMax: s.herzenMax, wurfSchaden: m.wurfSchaden, wuerfeProSek, dpsWurf: m.wurfSchaden * wuerfeProSek,
             schlagSchaden: m.schlagSchaden, schlaegeProSek, dpsSchlag: m.schlagSchaden * schlaegeProSek, tempo: s.tempo * K.TICKS_PRO_SEKUNDE,
             rolleAbkling: (s.abklingRolle === undefined ? K.ROLLE.abklingzeit : s.abklingRolle) / K.TICKS_PRO_SEKUNDE, // Ausweichrolle (#53): Abklingzeit in Sekunden
             rolleWeite: s.gleit > 0 ? K.SCHAETZE.gleitsocken.parameter.weite : K.ROLLE.weite, rolleSchutz: s.gleit > 0 ? K.SCHAETZE.gleitsocken.parameter.schutz / K.TICKS_PRO_SEKUNDE : 0 }; // #62: Weite in Kacheln, Schutz nach der Gleitsocken-Rolle in Sekunden
  }
  const SCHLUESSEL = Object.keys(kernwerte(messzustand.spieler[0]));
  // Startwerte je Figur (#48): der Zuwachs zählt ab dem Start DIESER Figur (der Flinke läuft von Anfang an schneller; das ist kein Zuwachs)
  const startMerk = {};
  function startwerte(figur) {
    const nr = figur > 0 ? figur : 0;
    if (!startMerk[nr]) startMerk[nr] = kernwerte(nr ? K.neuesSpiel(1, { raum: RAUM, phase: "spiel", freigeschaltet: [], figur: [nr] }).spieler[0] : messzustand.spieler[0]);
    return startMerk[nr];
  }

  // Einträge für die Liste: alles, was die Figur in `gesammelt` hat und in der Tabelle steht.
  function eintraege(s, tabelle) {
    return Object.keys(s.gesammelt || {}).filter((t) => tabelle[t] && s.gesammelt[t] > 0).map((t) => ({
      typ: t, name: tabelle[t].name, stufe: s.gesammelt[t], max: tabelle[t].maxStufe, wirkung: tabelle[t].beschreibung }));
  }

  // Aktiver Gegenstand der Figur (#42) für die Übersicht: Name, Ladung / Höchstwert, Wirkung; null, wenn sie keinen trägt.
  function aktivVon(s) {
    const d = K.AKTIVE[s.aktiv];
    const sek = (n) => Math.ceil(n / K.TICKS_PRO_SEKUNDE) + " s";
    const komma = (ticks) => String(ticks / K.TICKS_PRO_SEKUNDE).replace(".", ","); // Sekunden mit Komma (#61)
    const werte = d && d.zone ? "Radius " + String(d.zone.radius).replace(".", ",") + ", " + komma(d.zone.dauer) + " s" + (d.zone.schaden > 0 ? ", " + d.zone.schaden + " Schaden je " + komma(d.zone.takt) + " s" : "") // #61: Bodenzonen
      : d && d.kosten ? "kostet " + d.kosten + (d.kosten === 1 ? " Münze" : " Münzen") + (d.schaden ? ", " + d.schaden + " Schaden an allen" : "") + (d.tabelle ? ": " + d.herz + " Herz, " + d.muenzen + " Münzen oder nichts" : "") // #69
      : d && d.effekt === "zettelpost" ? "Partner +" + d.partner + " Ladung, " + komma(d.schutz) + " s unverwundbar; allein " + Math.floor(d.eigenAnteil * 100) + " % Ladung zurück"
      : d && d.effekt === "klassensprecher" ? komma(d.dauer) + " s auf deiner Seite, " + d.schaden + " Schaden je " + komma(d.takt) + " s"
      : d && d.effekt === "fundbuero" ? "holt Münzen und Gegenstände im Raum"
      : d && d.effekt === "sprint" ? komma(d.dauer) + " s Sprint, Tempo ×" + d.tempoFaktor + ", " + d.schaden + " Schaden und Rückstoß" // #62
      : d && d.flamme ? "brennt " + komma(d.flamme.brennDauer) + " s, " + d.flamme.schaden + " Schaden je " + komma(d.flamme.brennTakt) + " s"
      : d && d.strahl ? d.strahl.schaden + " Schaden, " + komma(d.strahl.dauer) + " s, Länge " + d.strahl.laenge // #60: Aktive II
      : d && d.magnet ? "Radius " + d.magnet.radius + ", zieht " + komma(d.magnet.dauer) + " s zu " + d.magnet.abstand + " Kacheln vor dir"
      : d && d.kuehl ? "Radius " + d.kuehl.radius + ", " + komma(d.kuehl.dauer) + " s, Schaden x" + String(d.kuehl.faktor).replace(".", ",") + " (Endgegner " + komma(d.kuehl.boss.dauer) + " s, x" + String(d.kuehl.boss.faktor).replace(".", ",") + ")"
      : d && d.flucht ? "Radius " + d.flucht.radius + ", " + komma(d.flucht.dauer) + " s"
      : d && d.versteck ? komma(d.versteck.dauer) + " s, Tempo x" + String(d.versteck.tempoFaktor).replace(".", ",")
      : d && d.marke ? "Radius " + String(d.marke.radius).replace(".", ",") + ", " + d.marke.schaden + " Schaden nach " + komma(d.marke.verzoegerung) + " s" + (d.marke.rueckstoss ? ", Rückstoß" : "") // #68
      : d && d.attrappe ? "lockt " + komma(d.attrappe.dauer) + " s, hält " + d.attrappe.leben + " Schaden"
      : d && d.schild ? "blockt " + komma(d.schild.dauer) + " s, du stehst still"
      : d && d.automat ? komma(d.automat.dauer) + " s, alle " + komma(d.automat.takt) + " s ein Ball (" + d.automat.schaden + " Schaden)"
      : d && d.schwarm ? "Glas: " + d.ladung + " Kills, ab " + d.schwarm.mindest + " auslösbar, " + d.schwarm.schaden + " Schaden je Flieger" : "";
    const status = [(s.extra || 0) > 0 ? "Mehrschaden +" + s.extra + " bis Raumende" : "", s.trommel ? "Lostrommel gedreht" : "", (s.energie || 0) > 0 ? "Energie " + sek(s.energie) : "",
                    (s.crash || 0) > 0 ? "Crash: kein Wurf " + sek(s.crash) : "", (s.versteck || 0) > 0 ? "Versteckspiel " + sek(s.versteck) : ""].filter(Boolean).join(", "); // #59: laufende Wirkungen
    return d ? { typ: s.aktiv, name: d.name, ladung: s.ladung || 0, max: d.ladung, wirkung: d.beschreibung, status, werte } : null;
  }

  // Wurfart der Figur (#56) für die Übersicht: Name und Wirkung; null, wenn sie keine hat.
  function wurfartVon(s) {
    const d = K.SCHAETZE[s.wurfart];
    return d ? { typ: s.wurfart, name: d.name, wirkung: d.beschreibung } : null;
  }

  // Schutz und Geschoss-Abwehr (#58) für die Übersicht: Zeilentexte (Vorrat des Notfallknopfs, Umschlag, Alarmfolie, Fresser, Parade); leer, wenn die Figur nichts davon hat.
  function schutzVon(s, schule) {
    const vorrat = K.notfallVorrat(s, schule), voll = K.SCHAETZE.notfallknopf.parameter.vorrat;
    return [s.notfallMax > 0 ? "Notfallknopf " + vorrat + " von " + voll[Math.min(schule || 0, voll.length - 1)] + " in diesem Stockwerk (Taste Q)" : "",
            s.umschlag > 0 ? (s.umschlagWeg ? "Schutzumschlag weg bis zum nächsten Raum" : "Schutzumschlag bereit") : "",
            s.alarm > 0 ? (s.alarmWeg ? "Alarmfolie ausgelöst" : "Alarmfolie bereit") : "",
            s.abfang > 0 ? "Abfangflieger: " + K.SCHAETZE.abfangflieger.parameter.anzahl + " Geschosse je Flieger" : "",
            s.frisst > 0 ? "Löschpapier-Flieger Stufe " + s.frisst : "",
            s.parade > 0 ? "Lineal-Parade" : ""].filter(Boolean);
  }

  // Alle Synergien (#44) für die Übersicht: Name, Zutaten, Wirkung und ob sie bei dieser Figur wirken.
  // team (#70): alle Figuren, für Synergien mit dem aktiven Gegenstand des Partners. Nur-Koop-Synergien tragen "(Koop)" im Namen.
  function synergienVon(s, team) {
    const aktiv = K.aktiveSynergien(s, team);
    return Object.keys(K.SYNERGIEN).map((t) => {
      const d = K.SYNERGIEN[t];
      return { typ: t, name: d.name + (d.koop ? " (Koop)" : ""), koop: !!d.koop, zutaten: d.zutaten.map((z) => z.name), wirkung: d.beschreibung, aktiv: aktiv.includes(t) };
    });
  }

  // Serien (#64): Zeilen für die Übersicht (aktueller Bonus, Zähler, Höchstwert); leer ohne die Gegenstände.
  function serienVon(s) {
    const S = K.SERIEN, zeilen = [];
    if (s.sternchen > 0) zeilen.push("Sternchenheft: +" + K.serienPlus(s, true) + " Wurf (" + (s.sternZ || 0) + " Treffer in Folge, je " + S.sternchen.je + " +" + S.sternchen.plus + ", höchstens +" + S.sternchen.max + ")");
    if (s.metronom > 0) zeilen.push("Metronom: +" + (K.serienPlus(s, true) - (s.sternchen > 0 ? K.serienPlus({ ...s, metronom: 0 }, true) : 0)) + " (" + (s.metroZ || 0) + " Kills in Folge, je " + S.metronom.je + " +" + S.metronom.plus + ", höchstens +" + S.metronom.max + ")");
    if (s.siegerpose > 0) zeilen.push("Siegerpose: " + Math.round(S.siegerpose.dauer / K.TICKS_PRO_SEKUNDE * 10) / 10 + " s unverwundbar nach jedem Sieg");
    if (s.fleiss > 0) zeilen.push("Fleißkärtchen: +" + S.fleiss.muenzen + " Münze für einen Raum ohne Treffer");
    if (zeilen.length > 0) zeilen.push("Rausch und Serien zusammen höchstens +" + S.deckel + " Schaden");
    return zeilen;
  }

  // Alle Werte einer Figur: Kernwerte, Zuwachs gegenüber dem Start, Listen, Rausch.
  function berechne(s, schule, team) {
    const w = kernwerte(s);
    const start = startwerte(s.figur);
    const zuwachs = {};
    for (const k of SCHLUESSEL) zuwachs[k] = rund(w[k] - start[k]);
    const c = s.figur > 0 ? K.CHARAKTERE[s.figur - 1] : null; // Figur mit Namen und Besonderheit (null: Standardwerte ohne Wahl)
    return { ...w, muenzen: s.muenzen || 0, muenzFaktor: 1 + (s.muenzPlus || 0), rabatt: s.rabatt || 0, glueck: K.glueckFaktor([s]), plan: s.plan > 0, sparschwein: s.sparschwein > 0, /* Wirtschaft (#66) */ schutzpunkte: s.schutz || 0, notfall: s.notfall > 0, entschuldigung: s.entschuldigung > 0, fluch: s.fluch > 0, /* Rettung (#65); Schlüssel "schutzpunkte", weil "schutz" die Liste aus #58 ist */ erfahrung: s.erfahrung, erfahrungNoetig: K.schwelle(s.stufe), herzen: s.herzen, zuwachs,
             figur: c ? { nr: s.figur, name: c.name, rolle: c.rolle, besonderheit: c.besonderheit } : null,
             serien: serienVon(s), rausch: s.rausch > 0 ? Math.ceil(s.rausch / K.TICKS_PRO_SEKUNDE) : 0, rauschPlus: s.rausch > 0 ? K.RAUSCH.schadenPlus : 0,
             aktiv: aktivVon(s), wurfart: wurfartVon(s), schutz: schutzVon(s, schule), synergien: synergienVon(s, team), faehigkeiten: eintraege(s, K.FAEHIGKEITEN), gegenstaende: eintraege(s, K.GEGENSTAENDE).concat(eintraege(s, K.SCHAETZE)) };
  }
  const alle = (zustand) => zustand.spieler.map((s) => berechne(s, zustand.schule, zustand.spieler));

  // Anzeige: deutsches Komma, höchstens eine Nachkommastelle ("3,8", "3"); plus(n): " (+1,5)" oder "" bei 0 und weniger.
  const zahl = (n) => String(Math.round(n * 10) / 10).replace(".", ",").replace(/^-0$/, "0");
  const plus = (n) => (Math.round(n * 10) / 10 > 0 ? " (+" + zahl(n) + ")" : "");

  return { berechne, alle, zahl, plus };
})();
if (typeof module !== "undefined") module.exports = Werte;
