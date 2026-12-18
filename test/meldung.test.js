const test = require("node:test");
const assert = require("node:assert");
const Meldung = require("../js/meldung.js");
const Kern = require("../js/kern.js");

const d = Meldung.zusatz(Kern.neuesSpiel(5, {}), { version: "20261218-abc", browser: "Mozilla/5.0 " + "x".repeat(300) });

test("Zusatzdaten: Version, Schule, Figur, Browser gekürzt, ohne Zustand trotzdem brauchbar", () => {
  assert.strictEqual(d.version, "20261218-abc");
  assert.strictEqual(d.schule, 1);
  assert.ok(d.figur >= 0);
  assert.ok(d.browser.length <= 100);
  const leer = Meldung.zusatz(null, {});
  assert.strictEqual(leer.schule, null);
  assert.ok(Meldung.text("fehler", "a", "b", leer).includes("Version: unbekannt"));
});

test("Link: richtige Vorlage, Titel mit Vorsatz, Felder kodiert", () => {
  const f = Meldung.link("bug", "Tür klemmt", "Es geht nicht & so", d);
  assert.ok(f.startsWith("https://github.com/pengozo/vibe-coding-q2/issues/new?template=fehler.yml&title=Fehler%3A%20T"));
  assert.ok(f.includes("&beschreibung=Es%20geht%20nicht%20%26%20so&spieldaten="));
  assert.ok(Meldung.link("idee", "x", "y", d).includes("template=wunsch.yml"));
  assert.ok(Meldung.link("quatsch", "x", "y", d).includes("template=fehler.yml"));
});

test("Link: lange Beschreibung wird gekürzt, Adresse bleibt unter der Grenze", () => {
  const url = Meldung.link("idee", "t", "ä".repeat(20000), d);
  assert.ok(url.length <= Meldung.MAX_URL, url.length);
  assert.ok(url.includes("beschreibung="));
});

test("Text enthält Titel, Beschreibung und Spieldaten, keine Namen-Felder", () => {
  const t = Meldung.text("wunsch", "Mehr Musik", "Bitte", d);
  assert.ok(t.startsWith("Wunsch: Mehr Musik\n\nBitte"));
  assert.ok(t.includes("Version: 20261218-abc"));
});

test("Fehlende Dateien: nur Bilder ohne Datei, KI-Zählung je Ordner, nur defekte Töne", () => {
  const r = Meldung.fehlendes(
    [{ name: "a", pfad: "items/a.png", quelle: "fehlt" }, { name: "b", pfad: "gegner/b.png", quelle: "ki" }, { name: "c", pfad: "gegner/c.png", quelle: "ki" },
      { name: "d", pfad: "items/d.png", quelle: "eigen" }, { name: "e", pfad: "items/e.png", quelle: null }],
    [{ name: "rolle", pfad: "ton/rolle.mp3", defekt: true }, { name: "wurf", pfad: "ton/wurf.mp3", defekt: false }, { name: "x", pfad: "ton/x.mp3" }]);
  assert.deepStrictEqual(r.bilder, [{ name: "a", pfad: "grafik/items/a.png" }]);
  assert.deepStrictEqual(r.ki, { gegner: 2 });
  assert.strictEqual(r.kiAnzahl, 2);
  assert.deepStrictEqual(r.kiListe, [{ name: "b", pfad: "grafik/gegner/b.png" }, { name: "c", pfad: "grafik/gegner/c.png" }]); // jede Datei einzeln
  assert.deepStrictEqual(r.toene, [{ name: "rolle", pfad: "ton/rolle.mp3" }]);
  assert.deepStrictEqual(Meldung.fehlendes([], []), { bilder: [], ki: {}, kiAnzahl: 0, kiListe: [], toene: [] });
});

test("Nachricht an die Plattform: Art bug/idee, Längen begrenzt, Zusatzfelder", () => {
  const n = Meldung.nachricht("idee", "  Mehr\n Musik " + "x".repeat(300), "t".repeat(5000), d);
  assert.strictEqual(n.typ, "meldung");
  assert.strictEqual(n.art, "idee");
  assert.ok(n.titel.length === 120 && !n.titel.includes("\n"));
  assert.strictEqual(n.text.length, 2000);
  assert.deepStrictEqual(Object.keys(n.zusatz), ["version", "schule", "stockwerk", "figur", "seed", "phase"]);
  assert.strictEqual(n.zusatz.version, "20261218-abc");
  assert.strictEqual(Meldung.nachricht("bug", "a", "b", d).art, "bug");
  assert.strictEqual(Meldung.nachricht("irgendwas", "a", "b", Meldung.zusatz(null, {})).zusatz.stockwerk, null);
});

test("Erwartete Bilder: neue Einträge in den Datensätzen erscheinen, auch ohne Bildfeld (items/<id>.png), ohne Doppelte", () => {
  const kern = {
    GEGENSTAENDE: { neuerKram: { name: "Neuer Kram" }, apfel: { name: "Apfel", bild: "items/apfel" } },
    AKTIVE: { blitz: { name: "Blitz", bild: "items/blitz" } },
    GEGNERTYPEN: { wurm: { bild: "gegner/wurm" } },
    ANDERES: { x: { name: "ohne Bild, kein Item-Satz" } },
    LISTE: [1, 2], ZAHL: 3, tick() {},
  };
  const e = Meldung.erwartet(kern);
  assert.deepStrictEqual(e.map((x) => x.pfad).sort(), ["gegner/wurm.png", "items/apfel.png", "items/blitz.png", "items/neuerKram.png"]);
  const r = Meldung.fehlendes(e.map((x) => ({ ...x, quelle: x.pfad === "items/apfel.png" ? "ki" : "fehlt" })), []);
  assert.deepStrictEqual(r.bilder.map((b) => b.pfad).sort(), ["grafik/gegner/wurm.png", "grafik/items/blitz.png", "grafik/items/neuerKram.png"]);
  assert.strictEqual(r.bilder.find((b) => b.pfad.endsWith("neuerKram.png")).name, "Neuer Kram");
});

test("Echter Kern: alle erwarteten Pfade sind gültig (png, kein Name von Personen nötig)", () => {
  const e = Meldung.erwartet(Kern);
  assert.ok(e.length > 20);
  e.forEach((x) => assert.match(x.pfad, /^[a-z]+\/[A-Za-z0-9_-]+\.png$/));
});

test("Wenn ein Gegenstand sein Bild unter anderem Namen hat (Tabelle der Ding-Bilder), dann erwartet die Liste diesen Pfad", () => {
  const kern = { AKTIVE: { navi: { name: "Navi" } } };
  assert.deepEqual(Meldung.erwartet(kern, { navi: "navi-flieger" }), [{ name: "Navi", pfad: "items/navi-flieger.png" }]);
  assert.deepEqual(Meldung.erwartet(kern), [{ name: "Navi", pfad: "items/navi.png" }]);
  assert.deepEqual(Meldung.erwartet({ SCHAETZE: { navi: { name: "Navi", bild: "items/navi" } } }, { navi: "navi-flieger" }), [{ name: "Navi", pfad: "items/navi-flieger.png" }]);
});

test("Dialog pausiert das Spiel nur im laufenden Einzelspiel", () => {
  const z = Kern.neuesSpiel(5, {});
  assert.strictEqual(Meldung.pausierenNoetig({ ...z, phase: "spiel" }), true);
  assert.strictEqual(Meldung.pausierenNoetig({ ...z, phase: "pause" }), false);
  assert.strictEqual(Meldung.pausierenNoetig({ ...z, phase: "titel" }), false);
  assert.strictEqual(Meldung.pausierenNoetig({ ...z, phase: "spiel", spieler: [z.spieler[0], z.spieler[0]] }), false);
  assert.strictEqual(Meldung.pausierenNoetig(null), false);
});

test("Wenn eine Liste kopiert wird, dann steht jeder Eintrag in einer Zeile 'Name → Pfad (Größe)', ohne Kürzung und ohne weitere-Zeile", () => {
  const e = Array.from({ length: 40 }, (_, i) => ({ name: "Bild " + i, pfad: "grafik/randdeko/b" + i + ".png", groesse: "32×32" }));
  const zeilen = Meldung.kopierText(e).split("\n");
  assert.strictEqual(zeilen.length, 40);
  assert.strictEqual(zeilen[0], "Bild 0 → grafik/randdeko/b0.png (32×32)");
  assert.ok(!/weitere/.test(zeilen.join("\n")));
});

test("Wenn ein Eintrag keine Größe hat oder ein KI-Bild ist, dann entfällt die Klammer bzw. kommt der KI-Vermerk; leere Liste gibt leeren Text", () => {
  assert.strictEqual(Meldung.kopierText([{ name: "Gong", pfad: "ton/gong.mp3" }]), "Gong → ton/gong.mp3");
  assert.strictEqual(Meldung.kopierText([{ name: "A", pfad: "grafik/a.png", groesse: "32×32", ki: true }]), "A → grafik/a.png (32×32) – KI-Bild, gern selbst zeichnen");
  assert.strictEqual(Meldung.kopierText([]), "");
  assert.strictEqual(Meldung.kopierText(null), "");
});
