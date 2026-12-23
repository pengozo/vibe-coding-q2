// Tests für #50 Musik. Nahtstelle: Musik.stueckFuer(zustand) mit echten Kern-Zuständen, der Abspieler mit Attrappen für Audio.
const { test, assert, Kern, bossKampf, ohneRuhe, glocke, ticks } = require("./hilfen.js");
const Musik = require("../js/musik.js");

const lauf = (schule = 0) => Kern.neuesSpiel(1, { phase: "spiel", schule });
const alsBallmaschine = (z) => ({ ...z, gegner: z.gegner.map((g) => ({ ...g, typ: "ballmaschine" })) });

test("Wenn der Titel zu sehen ist, dann ist es still", () => {
  assert.equal(Musik.stueckFuer(Kern.neuesSpiel(1)), null);
});

test("Wenn ein Lauf in Schule 1 oder 2 läuft, dann spielt deren Schleife (auch in der Pause)", () => {
  assert.equal(Musik.stueckFuer(lauf(0)), "schule1");
  assert.equal(Musik.stueckFuer(lauf(1)), "schule2");
  assert.equal(Musik.stueckFuer({ ...lauf(0), phase: "pause" }), "schule1");
});

test("Wenn im Raum ein Endgegner lebt und die Ankunftsruhe vorbei ist, dann spielt die Bossmusik", () => {
  const b = bossKampf();
  assert.ok(glocke(b));
  assert.equal(Musik.stueckFuer({ ...b, ruhe: 5 }), "schule1", "Ankunftsruhe: noch die Schleife");
  assert.equal(Musik.stueckFuer(ohneRuhe(b)), "boss_glocke");
  assert.equal(Musik.stueckFuer(alsBallmaschine(ohneRuhe({ ...b, schule: 1 }))), "boss_ballmaschine");
  assert.equal(Musik.stueckFuer(Kern.tick(ohneRuhe(b), [])), "boss_glocke");
});

test("Wenn der Endgegner besiegt ist, dann spielt wieder die Schleife der Schule", () => {
  const b = ohneRuhe(bossKampf());
  assert.equal(Musik.stueckFuer({ ...b, gegner: b.gegner.map((g) => ({ ...g, leben: 0 })) }), "schule1");
  assert.equal(Musik.stueckFuer({ ...b, gegner: [] }), "schule1");
});

test("Wenn der Lauf vorbei oder gewonnen ist, dann kommt der Jingle", () => {
  assert.equal(Musik.stueckFuer({ ...lauf(), phase: "vorbei" }), "vorbei");
  assert.equal(Musik.stueckFuer({ ...lauf(1), phase: "sieg" }), "sieg_schulschluss"); // #77: der Sieg ist der Schulschluss nach Schule 3
});

// --- Abspieler mit Attrappen ---
function attrappe() {
  const alle = {};
  const neuesAudio = (url) => {
    const a = { url, volume: 1, paused: true, ended: false, currentTime: 0, loop: false, plays: 0,
      addEventListener(art, f) { this.fehler = f; },
      play() { this.plays++; this.paused = false; return Promise.resolve(); },
      pause() { this.paused = true; } };
    alle[url.replace("ton/musik/", "").replace(".mp3", "")] = a;
    return a;
  };
  return { alle, neuesAudio };
}
const speicherAttrappe = () => { const d = {}; return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = v; }, d }; };
const neu = (extra = {}) => { const at = attrappe(); const stumm = { an: false }; const a = Musik.abspieler({ neuesAudio: at.neuesAudio, stumm: () => stumm.an, ...extra }); return { a, at, stumm }; };

test("Wenn noch keine Eingabe war, dann bleibt es still und es wird nichts geladen", () => {
  const { a, at } = neu();
  a.schritt("schule1", false, 16);
  assert.deepEqual(Object.keys(at.alle), []);
});

test("Wenn die erste Eingabe war, dann startet die Schleife und blendet ein (Schleife loop)", () => {
  const { a, at } = neu();
  a.entsperren();
  a.schritt("schule1", false, 16);
  assert.equal(at.alle.schule1.paused, false);
  assert.equal(at.alle.schule1.loop, true);
  assert.ok(at.alle.schule1.volume > 0 && at.alle.schule1.volume < a.zustand.lautstaerke, "blendet ein, springt nicht");
  for (let n = 0; n < 60; n++) a.schritt("schule1", false, 16);
  assert.ok(Math.abs(at.alle.schule1.volume - a.zustand.lautstaerke) < 1e-9);
});

test("Wenn das Stück wechselt, dann blendet das alte aus (und pausiert) und das neue ein", () => {
  const { a, at } = neu();
  a.entsperren();
  for (let n = 0; n < 60; n++) a.schritt("schule1", false, 16);
  a.schritt("boss_glocke", false, 16);
  assert.ok(at.alle.schule1.volume < a.zustand.lautstaerke && at.alle.schule1.volume > 0);
  assert.ok(at.alle.boss_glocke.volume > 0);
  for (let n = 0; n < 60; n++) a.schritt("boss_glocke", false, 16);
  assert.equal(at.alle.schule1.volume, 0);
  assert.equal(at.alle.schule1.paused, true);
  assert.ok(Math.abs(at.alle.boss_glocke.volume - a.zustand.lautstaerke) < 1e-9);
});

test("Wenn pausiert wird, dann ist die Musik auf 30 % gedämpft; ohne Pause wieder voll", () => {
  const { a, at } = neu();
  a.entsperren();
  for (let n = 0; n < 60; n++) a.schritt("schule1", true, 16);
  assert.ok(Math.abs(at.alle.schule1.volume - a.zustand.lautstaerke * 0.3) < 1e-9);
  for (let n = 0; n < 60; n++) a.schritt("schule1", false, 16);
  assert.ok(Math.abs(at.alle.schule1.volume - a.zustand.lautstaerke) < 1e-9);
});

test("Wenn stumm (M, vom Ton-Abspieler) gilt, dann ist die Musik aus", () => {
  const { a, at, stumm } = neu();
  a.entsperren();
  for (let n = 0; n < 60; n++) a.schritt("schule1", false, 16);
  stumm.an = true;
  for (let n = 0; n < 60; n++) a.schritt("schule1", false, 16);
  assert.equal(at.alle.schule1.volume, 0);
  assert.equal(at.alle.schule1.paused, true);
  stumm.an = false;
  a.schritt("schule1", false, 16);
  assert.equal(at.alle.schule1.paused, false);
});

test("Wenn der Jingle kommt, dann spielt er einmal ohne Schleife und danach bleibt es still", () => {
  const { a, at } = neu();
  a.entsperren();
  for (let n = 0; n < 60; n++) a.schritt("schule1", false, 16);
  a.schritt("vorbei", false, 16);
  assert.equal(at.alle.vorbei.loop, false);
  assert.equal(at.alle.vorbei.plays, 1);
  at.alle.vorbei.paused = true; at.alle.vorbei.ended = true; // Jingle ist zu Ende
  for (let n = 0; n < 200; n++) a.schritt("vorbei", false, 16);
  assert.equal(at.alle.vorbei.plays, 1, "kein zweites Abspielen");
  assert.equal(at.alle.schule1.paused, true);
});

test("Wenn die Lautstärke geändert wird, dann gilt sie in Stufen und wird gespeichert", () => {
  const speicher = speicherAttrappe();
  const { a } = neu({ speicher });
  const vorher = a.zustand.lautstaerke;
  a.lauter();
  assert.ok(a.zustand.lautstaerke > vorher);
  assert.ok(JSON.parse(speicher.d[Musik.SCHLUESSEL]).lautstaerke === a.zustand.lautstaerke);
  for (let n = 0; n < 40; n++) a.leiser();
  assert.equal(a.zustand.lautstaerke, 0);
  assert.equal(a.hinweis(), "Musik aus");
  assert.equal(neu({ speicher }).a.zustand.lautstaerke, 0, "beim nächsten Start wieder gelesen");
  for (let n = 0; n < 40; n++) a.lauter();
  assert.equal(a.zustand.lautstaerke, 1);
});

test("Wenn der gespeicherte Eintrag kaputt ist, dann gilt der Standard", () => {
  const s = { getItem: () => "{kaputt", setItem() { throw new Error("voll"); } };
  const { a } = neu({ speicher: s });
  assert.equal(a.zustand.lautstaerke, 0.35);
  a.lauter(); // Speichern schlägt fehl: kein Fehler
});

test("Wenn die Datei fehlt oder play() abgelehnt wird, dann gibt es keinen Fehler", async () => {
  const { a, at } = neu({ neuesAudio: (url) => { const x = attrappe().neuesAudio(url); x.play = () => Promise.reject(new Error("abgelehnt")); return x; } });
  a.entsperren();
  a.schritt("schule1", false, 16);
  a.stuecke.schule1.audio.fehler();
  for (let n = 0; n < 10; n++) a.schritt("schule1", false, 16);
  await new Promise((r) => setTimeout(r, 5));
  const wirft = Musik.abspieler({ neuesAudio: () => { throw new Error("kein Audio"); } });
  wirft.entsperren();
  wirft.schritt("schule1", false, 16);
});

test("Wenn die Datei der Schule 3 fehlt, dann spielt stattdessen die Schleife der Schule 2 (#74)", () => {
  const { a, at } = neu();
  a.entsperren();
  a.schritt("schule3", false, 16);
  at.alle.schule3.fehler();
  for (let n = 0; n < 60; n++) a.schritt("schule3", false, 16);
  assert.equal(at.alle.schule2.paused, false);
  assert.ok(at.alle.schule2.volume > 0);
  assert.equal(at.alle.schule3.paused, true);
});

test("Wenn die neuen Stücke (#77) fehlen, dann spielen Bossmusik der Glocke und der alte Sieg-Jingle (einmal, ohne Schleife)", () => {
  const { a, at } = neu();
  a.entsperren();
  a.schritt("boss_turmuhr", false, 16);
  at.alle.boss_turmuhr.fehler();
  for (let n = 0; n < 60; n++) a.schritt("boss_turmuhr", false, 16);
  assert.ok(at.alle.boss_glocke.volume > 0 && at.alle.boss_glocke.paused === false);
  a.schritt("sieg_schulschluss", false, 16);
  at.alle.sieg_schulschluss.fehler();
  for (let n = 0; n < 60; n++) a.schritt("sieg_schulschluss", false, 16);
  assert.equal(at.alle.sieg.paused, false);
  assert.equal(at.alle.sieg.loop, false);
});

// --- Nachladen vom Spielserver (#114) ---
test("Wenn die Musik nachgeladen wird, dann startet das Stück, sobald die Datei da ist; geladen wird sie nur einmal", async () => {
  const Nachladen = require("../js/nachladen.js");
  const rufe = [];
  class Audio { constructor() { this.paused = true; this.volume = 1; this.plays = 0; } play() { this.plays++; this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } addEventListener() {} }
  const fenster = { Audio, EINGEBETTET: {}, NACHLADBAR: { "ton/musik/schule1.mp3": "abc" }, LOBBY_ADRESSE: "https://server/spiel/api/lobby", URL: { createObjectURL: () => "blob:1" }, fetch: (u, o) => { rufe.push([u, o.credentials]); return Promise.resolve({ ok: true, blob: () => Promise.resolve({}) }); } };
  const a = Musik.abspieler({ neuesAudio: (url) => Musik.audioFuer(fenster, url) });
  a.entsperren();
  a.schritt("schule1", false, 100);
  assert.equal(a.stuecke.schule1.audio.plays, 0, "wartet auf die Datei");
  await new Promise((f) => setTimeout(f, 5));
  a.schritt("schule1", false, 100);
  assert.equal(a.stuecke.schule1.audio.plays, 1);
  assert.equal(a.stuecke.schule1.audio.src, "blob:1");
  assert.deepEqual(rufe, [["https://server/spiel/ton/musik/schule1.mp3?v=abc", "omit"]]);
  assert.equal(Nachladen.noetig({}, "ton/musik/schule1.mp3"), false, "neben dem Spiel liegt die Datei selbst");
});

test("Wenn der Spielserver nicht antwortet, dann bleibt es still und das Spiel läuft weiter", async () => {
  class Audio { constructor() { this.paused = true; } play() { throw new Error("darf nicht starten"); } pause() {} addEventListener() {} }
  const fenster = { Audio, EINGEBETTET: {}, NACHLADBAR: { "ton/musik/schule2.mp3": "abc" }, LOBBY_ADRESSE: "https://server/api/lobby", fetch: () => Promise.reject(new Error("weg")) };
  const a = Musik.abspieler({ neuesAudio: (url) => Musik.audioFuer(fenster, url) });
  a.entsperren();
  a.schritt("schule2", false, 100);
  await new Promise((f) => setTimeout(f, 5));
  a.schritt("schule2", false, 100);
  assert.equal(a.stuecke.schule2.defekt, true);
});
