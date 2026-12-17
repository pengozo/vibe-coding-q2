(() => {
  const element = id => document.getElementById(id);
  const ctx = element("raum").getContext("2d");
  const mini = element("karte").getContext("2d");
  // Eigenständige Tastensteuerung der Karte, ohne Maus- und Kampfeingaben.
  const tasten = { KeyW: "oben", KeyA: "links", KeyS: "unten", KeyD: "rechts" };
  let gedrueckt = {};
  window.addEventListener("keydown", e => {
    if (tasten[e.code]) gedrueckt[tasten[e.code]] = true;
    if (e.code === "Escape" && !e.repeat) gedrueckt.pause = true;
  });
  window.addEventListener("keyup", e => { if (tasten[e.code]) delete gedrueckt[tasten[e.code]]; });
  window.addEventListener("blur", () => { gedrueckt = {}; });
  const atlas = new Image();
  atlas.src = "assets/atlas.png";
  ctx.imageSmoothingEnabled = false;
  const seed = () => Date.now() % 2147483647;
  let z = Schulmap.beginne(seed());
  let figur = 1;
  element("figur").onclick = () => {
    figur = 3 - figur;
    element("figur").textContent = "Figur " + figur;
  };
  element("neu").onclick = () => { z = Schulmap.beginne(seed()); };

  function bild(id, x, y, farbe) {
    const f = window.SchulAtlas?.frames[id];
    if (!f || !atlas.naturalWidth) {
      if (farbe) {
        ctx.fillStyle = farbe;
        ctx.fillRect(x + 2, y + 2, 28, 28);
      }
      return;
    }
    ctx.drawImage(atlas, f.x, f.y, f.w, f.h, Math.round(x), Math.round(y), f.w, f.h);
  }

  function karte() {
    mini.clearRect(0, 0, 60, 32);
    for (const r of Object.values(z.plan.raeume)) {
      const x = r.feld % 3 * 20, y = Math.floor(r.feld / 3) * 16;
      mini.fillStyle = "#b3d4d5";
      if ("rechts" in r.tueren) mini.fillRect(x + 16, y + 7, 8, 2);
      if ("unten" in r.tueren) mini.fillRect(x + 9, y + 12, 2, 8);
      mini.fillStyle = r.feld === z.plan.ziel ? "#41b99a" : z.besucht[r.feld] ? "#81a8c0" : "#553851";
      mini.fillRect(x + 2, y + 2, 16, 12);
      if (r.feld === z.ort) {
        mini.fillStyle = "#ffca43";
        mini.fillRect(x + 5, y + 4, 10, 8);
      }
    }
  }

  function zeichne() {
    const r = z.plan.raeume[z.ort], s = z.lauf.spieler[0];
    const boden = ["parkett-0", "labor", "fliesen"][z.ebene];
    const thema = ["mathe", "labor", "sprachen"][z.ebene];
    ctx.fillStyle = "#d99665";
    ctx.fillRect(0, 0, 480, 352);
    for (let j = 0; j < 11; j++) {
      for (let i = 0; i < 15; i++) {
        const rand = r.kacheln[j][i] === "#";
        const id = rand ? (j === 0 ? "wand" : "mauer") : z.ebene ? boden : "parkett-" + (i + j * 2 + Math.floor(i / 4)) % 3;
        bild(id, i * 32, j * 32, rand ? "#683d3e" : null);
      }
    }
    for (const i of [1,2,11,12]) {
      bild("fenster", i * 32, 0);
      for (let j = 0; j < 108; j++) {
        ctx.fillStyle = "rgba(255,244,171," + (.34 * (1 - j / 108)) + ")";
        const x = i * 32 + Math.floor(j / 2);
        ctx.fillRect(x, j + 32, 13, 1);
        ctx.fillRect(x + 15, j + 32, 13, 1);
      }
    }
    bild("tafel-" + thema, 128, 0);
    bild("uhr", 288, 0);
    const wege = { oben: [7,0,0], rechts: [14,5,1], unten: [7,10,2], links: [0,5,3] };
    for (const seite of Object.keys(r.tueren)) {
      const [x,y,d] = wege[seite];
      ctx.save();
      ctx.translate(x * 32 + 16, y * 32 + 16);
      ctx.rotate(d * Math.PI / 2);
      bild("tuer-auf", -16, -16, "#ffca43");
      ctx.restore();
    }
    if (r.typ === 4) {
      bild(z.ebene < 2 ? "treppe" : "tuer-auf", 224, 96, "#41b99a");
      ctx.fillStyle = "#41b99a";
      ctx.fillRect(225, 128, 30, 3);
    }
    const laufbild = Math.floor(z.schritt / 8) % 4;
    const teile = r.moebel.map(m => ({ id: m.id, x: m.x*32, y: m.y*32, tiefe: m.y+.5 }));
    teile.push({ id: "spieler-" + figur + "-" + z.richtung + "-" + laufbild,
      x: s.x*32 - 16, y: s.y*32 - 30, tiefe: s.y, mensch: true });
    for (const ding of teile.sort((a,b) => a.tiefe - b.tiefe)) {
      ctx.fillStyle = "#38284255";
      ctx.beginPath();
      ctx.ellipse(ding.x+16, ding.y+29, ding.mensch ? 10 : 14, 3, 0, 0, Math.PI*2);
      ctx.fill();
      bild(ding.id, ding.x, ding.y, ding.mensch ? "#1884af" : "#95503d");
    }
    if (z.fertig || z.lauf.phase === "pause") {
      ctx.fillStyle = "#241c32d9";
      ctx.fillRect(0, 0, 480, 352);
      ctx.fillStyle = "#ffca43";
      ctx.font = "bold 36px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(z.fertig ? "Schulschluss!" : "Pause", 240, 178);
      ctx.fillStyle = "#fff0c1";
      ctx.font = "15px system-ui";
      ctx.fillText(z.fertig ? "Du hast den Haupteingang erreicht." : "Weiter mit Esc", 240, 210);
    }
  }

  let anzeige = "";
  function kopf() {
    const key = [z.seed, z.ebene, z.ort, z.fertig].join("/");
    if (anzeige === key) return;
    anzeige = key;
    karte();
    element("titel").textContent = ["2. OG", "1. OG", "EG"][z.ebene] + " · " + z.plan.fach;
    element("ort").textContent = z.plan.raeume[z.ort].name + " · " + Object.keys(z.besucht).length + " von 5 Räumen besucht";
    element("ziel").textContent = z.fertig ? "Mit „Neue Karte“ beginnt ein neuer Rundgang." :
      z.ort !== z.plan.ziel ? "WASD zum Laufen · Folge den Türen bis zum grünen Raum." :
      z.ebene === 2 ? "Durch die grün markierte Tür zum Schulhof." : "Über die grün markierte Treppe nach unten.";
  }

  let letzteZeit = null, rest = 0;
  function frame(jetzt) {
    rest += Math.min(100, jetzt - (letzteZeit ?? jetzt));
    letzteZeit = jetzt;
    while (rest >= 1000 / Kern.TICKS_PRO_SEKUNDE) {
      z = Schulmap.tick(z, gedrueckt);
      gedrueckt.pause = false;
      rest -= 1000 / Kern.TICKS_PRO_SEKUNDE;
    }
    kopf();
    zeichne();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
