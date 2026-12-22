// Grafik der Raumereignisse (#104): Stromausfall, Feueralarm, Vertretungsstunde, Frisch gewischt, Hitzefrei. Nur Anzeige; die Regeln stehen im Kern (EREIGNISSE).
// Z ist das Objekt Zeichnen. Drei Ebenen: boden (unter den Figuren), welt (über Figuren und Wänden), schirm (fest am Bildschirm, unter dem HUD).
// Alles hängt nur am Tickzähler, nie am Zufall. Mit „Weniger Bewegung“ stehen die Effekte still, erkennbar bleiben sie.
const Stimmung = (function () {
  const P = 2; // ein Bildpunkt der Pixelgrafik in Bildschirmpunkten
  const streu = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const auf = (v) => Math.round(v / P) * P;
  const ruhig = () => typeof Einstellungen !== "undefined" && Einstellungen.ruhig();
  // Wie deutlich ist das Ereignis gerade? Blendet beim Betreten ein und nach dem Ende aus (0 bis 1).
  const staerke = (e) => (!e ? 0 : e.stufe === "laeuft" ? Math.min(1, (e.seit + 6) / 24) : Math.max(0, 1 - e.seit / 45));
  // Zeichnet ein kleines Pixelbild aus Textzeilen; farben: Zeichen -> Farbe
  function pixel(ctx, zeilen, farben, x, y, gr = P) {
    zeilen.forEach((z, j) => { for (let i = 0; i < z.length; i++) if (farben[z[i]]) { ctx.fillStyle = farben[z[i]]; ctx.fillRect(auf(x) + i * gr, auf(y) + j * gr, gr, gr); } });
  }
  const K = "#1c1826";
  const SCHILD = ["....KK....", "...KYYK...", "...KYYK...", "..KYKKYK..", "..KYKKYK..", ".KYYKKYYK.", ".KYYYYYYK.", ".KYYKKYYK.", "KYYYYYYYYK", "KKKKKKKKKK", ".OO....OO."];
  const EIMER = ["..KKKKKK..", ".K......K.", "KKKKKKKKKK", "KbBBBBBbbK", "KBBBBBBbbK", ".KBBBBbbK.", ".KBBBBbbK.", "..KBBBbK..", "..KKKKKK.."];
  const ZETTEL = [["WWWW", "WgWW", "WWgW", "WgWW", "WWWW"], [".WWW.", "WgWW.", ".WWgW", "..WWW"], ["WWWWW", "gWgWg"], ["..WWW", ".WWgW", "WgWW.", "WWW.."]];
  const TROPFEN = [".b.", "bWb", "bbb", ".b."];

  const jeBoden = (raum, tun) => raum.kacheln.forEach((zeile, j) => { for (let i = 0; i < zeile.length; i++) if (zeile[i] !== "#" && zeile[i] !== "T" && zeile[i] !== "X") tun(i, j); });
  // Freie Bodenkacheln, fest gemischt (für Zettel, Schilder, Eimer)
  function plaetze(raum, n, salz) {
    const alle = [];
    raum.kacheln.forEach((zeile, j) => { for (let i = 1; i < zeile.length - 1; i++) if (zeile[i] === "." && j > 1) alle.push({ i, j, w: streu(i * 7 + salz, j * 3) }); });
    return alle.sort((a, b) => a.w - b.w).slice(0, n);
  }

  // ---------- Boden ----------
  const BODEN = {
    gewischt(Z, ctx, z, s, t) {
      ctx.fillStyle = "rgba(120,205,240," + 0.17 * s + ")";
      jeBoden(z.raum, (i, j) => { const p = Z.bildschirm(i, j); ctx.fillRect(p.x, p.y, Z.KACHEL_B, Z.KACHEL_H); });
      // Spiegelbilder der Figuren und Gegner vom letzten Bild: auf dem Kopf, blass, nach unten schwächer
      ctx.save();
      for (const b of Z.spiegelbilder || []) {
        ctx.globalAlpha = 0.3 * s;
        ctx.save();
        ctx.translate(0, 2 * b.fuss);
        ctx.scale(1, -1);
        ctx.drawImage(b.bild, b.x, b.y, b.b, b.h);
        ctx.restore();
      }
      ctx.restore();
      // Glanzstreifen, die langsam über den Boden ziehen
      ctx.fillStyle = "#ffffff";
      jeBoden(z.raum, (i, j) => {
        const w = ((i * 3 + j * 5) * 16 + (ruhig() ? 0 : t * 0.8)) % 420;
        if (w > 64) return;
        const p = Z.bildschirm(i, j);
        ctx.globalAlpha = 0.3 * s * Math.sin((w / 64) * Math.PI);
        for (let k = 0; k < 9; k++) ctx.fillRect(p.x + auf(w * 0.5) + 14 - k * P, p.y + 10 + k * P, 6, P);
        for (let k = 0; k < 5; k++) ctx.fillRect(p.x + auf(w * 0.5) + 26 - k * P, p.y + 14 + k * P, P, P);
      });
      ctx.globalAlpha = s;
      const orte = plaetze(z.raum, 3, 11);
      orte.slice(0, 2).forEach((o) => { const p = Z.bildschirm(o.i, o.j); ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(p.x + 8, p.y + 34, 32, 6); pixel(ctx, SCHILD, { K, Y: "#ffd23f", O: "#8a6a10" }, p.x + 9, p.y + 2, 3); });
      if (orte[2]) { const p = Z.bildschirm(orte[2].i, orte[2].j); pixel(ctx, EIMER, { K, B: "#3f8fd0", b: "#2b6ba6" }, p.x + 9, p.y + 8, 3); }
      ctx.globalAlpha = 1;
    },
    vertretung(Z, ctx, z, s) { // verstreute Zettel
      plaetze(z.raum, 12, 5).forEach((o, k) => { const p = Z.bildschirm(o.i, o.j); ctx.globalAlpha = 0.9 * s; pixel(ctx, ZETTEL[k % 4], { W: k % 3 ? "#f6f0dc" : "#cfe6f5", g: "#8c93a8" }, p.x + 6 + 20 * streu(k, 2), p.y + 8 + 16 * streu(k, 3), 3); });
      ctx.globalAlpha = 1;
    },
    hitzefrei(Z, ctx, z, s, t) { // Sonnenflecken: die Fenster werfen schräge Lichtfelder auf den Boden (nie auf Wände)
      ctx.save();
      nurBoden(Z, ctx, z.raum);
      for (const { x, y } of fenster(Z, z.raum)) {
        ctx.fillStyle = "rgba(255,226,130," + (0.3 + (ruhig() ? 0 : 0.05 * Math.sin(t / 50 + x))) * s + ")";
        for (const v of [54, 130]) { const h = 66; ctx.beginPath(); ctx.moveTo(x + 6 + v * 0.7, y + v); ctx.lineTo(x + 74 + v * 0.7, y + v); ctx.lineTo(x + 74 + (v + h) * 0.7, y + v + h); ctx.lineTo(x + 6 + (v + h) * 0.7, y + v + h); ctx.closePath(); ctx.fill(); }
      }
      ctx.restore();
    },
    feueralarm(Z, ctx, z, s, t) { // rotes Licht streicht über den Boden
      const p = ruhig() ? 0.5 : 0.5 + 0.5 * Math.sin(t / 9);
      ctx.fillStyle = "rgba(255,50,40," + (0.05 + 0.13 * p) * s + ")";
      jeBoden(z.raum, (i, j) => { const q = Z.bildschirm(i, j); ctx.fillRect(q.x, q.y, Z.KACHEL_B, Z.KACHEL_H); });
    },
  };
  // Drei Fenster in den oberen Wänden: Stellen, unter denen Boden liegt, gut verteilt. { x, y } = linke obere Ecke auf der Wand (Bildschirmpunkte)
  let fensterMerk = null;
  function fensterKacheln(raum, umg) {
    if (fensterMerk && fensterMerk.kacheln === raum.kacheln) return fensterMerk.liste;
    const k = raum.kacheln, orte = [], voll = new Set(); // voll: Spalten der oberen Wand mit Spind, Uhr oder Poster
    for (const d of (umg && umg.wand) || []) for (let n = 0; n < (d.eintrag.w || 32) / 32; n++) voll.add(d.i + n);
    for (let i = 1; i < raum.breite - 2; i++) for (let j = 0; j < raum.hoehe - 3; j++) {
      const frei = (jj) => k[jj][i] !== "#" && k[jj][i + 1] !== "#" && k[jj][i] !== "T" && k[jj][i] !== "X";
      if (k[j][i] === "#" && k[j][i + 1] === "#" && (j > 0 || !(voll.has(i) || voll.has(i + 1))) && frei(j + 1) && frei(j + 2)) { orte.push({ i, j }); break; }
    }
    const liste = [0.12, 0.45, 0.78].map((u) => orte[Math.floor(u * orte.length)]).filter((o, n, a) => o && !a.slice(0, n).some((q) => q && Math.abs(q.i - o.i) < 2));
    fensterMerk = { kacheln: raum.kacheln, liste };
    return liste;
  }
  const fenster = (Z, raum) => fensterKacheln(raum, Z.umg).map((o) => { const p = Z.bildschirm(o.i, o.j); return { x: p.x + 24, y: p.y - 2 }; });
  function nurBoden(Z, ctx, raum) {
    ctx.beginPath();
    raum.kacheln.forEach((zeile, j) => { for (let i = 0; i < zeile.length; i++) if (zeile[i] !== "#") { const p = Z.bildschirm(i, j); ctx.rect(p.x, p.y, Z.KACHEL_B, Z.KACHEL_H); } });
    ctx.clip();
  }

  // ---------- über Figuren und Wänden ----------
  // Lichtlöcher im Dunkeln: [x, y, Radius] in Bildschirmpunkten der Welt
  function lichter(Z, z) {
    const l = [], punkt = (x, y, r) => { const p = Z.bildschirm(x, y); l.push([p.x, p.y - 14, r * Z.KACHEL_B]); };
    for (const s of z.spieler) if (!s.raus) punkt(s.x, s.y, s.herzen > 0 ? 3.6 : 1.2);
    for (const g of z.geschosse) punkt(g.x, g.y, g.von === "gegner" ? 1 : 0.8);
    for (const d of z.gegenstaende) punkt(d.x, d.y, 0.8);
    for (const p of (z.pfuetzen || []).concat(z.zonen || [])) punkt(p.x, p.y, (p.radius || 1) + 0.7);
    for (const e of z.gegner) { // wer angreift, ist ganz zu sehen, samt der Fläche, die er trifft
      if (["zielen", "strahl", "stuermen", "wackeln", "warnen", "kippen", "rollen"].includes(e.phase)) punkt(e.x, e.y, 1.7);
      if (e.zone) punkt(e.zone.x, e.zone.y, 1.7);
      for (const o of e.lachen || []) punkt(o.x, o.y, 1.5);
      for (const o of e.linien || []) for (let k = 0; k <= 4; k++) punkt(o.x + (o.ex - o.x) * k / 4, o.y + (o.ey - o.y) * k / 4, 1);
      const a = Z.anlaufVon(e);
      if (a && e.richtung) for (let k = 0; k <= a.laenge; k += 0.8) punkt(e.x + e.richtung.x * k, e.y + e.richtung.y * k, 1);
    }
    return l;
  }
  let dunkel = null;
  const WELT = {
    stromausfall(Z, ctx, z, s, t) {
      const g = Z.groesse(z.raum), v = Z.versatz, e = z.ereignis, T = 4; // T: ein Punkt der Dunkelheit ist 4 × 4 groß, passend zur Pixelgrafik
      let alpha = 0.93 * s;
      if (!ruhig() && (e.stufe === "laeuft" ? e.seit < 40 : true)) alpha *= [1, 0.25, 0.9, 0.4, 1][Math.floor(e.seit / 5) % 5]; // die Lampen flackern beim Aus- und Angehen
      if (!dunkel) dunkel = document.createElement("canvas");
      const w = Math.ceil(g.breite / T), h = Math.ceil(g.hoehe / T);
      if (dunkel.width !== w || dunkel.height !== h) { dunkel.width = w; dunkel.height = h; }
      const k = dunkel.getContext("2d");
      k.globalCompositeOperation = "source-over";
      k.clearRect(0, 0, w, h);
      k.fillStyle = "rgba(9,10,30," + alpha + ")";
      k.fillRect(0, 0, w, h);
      k.globalCompositeOperation = "destination-out";
      const zittern = ruhig() ? 0 : Math.sin(t / 7) * 3;
      for (const [x, y, r0] of lichter(Z, z)) for (const [teil, stark] of [[1, 0.4], [0.82, 0.5], [0.64, 1]]) { // drei Stufen statt eines weichen Verlaufs
        const r = r0 * teil + zittern;
        k.fillStyle = "rgba(0,0,0," + stark + ")";
        k.beginPath(); k.ellipse((x - v.x) / T, (y - v.y) / T, r / T, r * 0.8 / T, 0, 0, Math.PI * 2); k.fill();
      }
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(dunkel, v.x, v.y, w * T, h * T);
      for (const e2 of z.gegner) { // Augen leuchten im Dunkeln und blinzeln ab und zu
        if ((t + e2.id * 37) % 170 < 6) continue;
        const p = Z.bildschirm(e2.x, e2.y);
        ctx.globalAlpha = alpha;
        for (const d of [-8, 4]) { ctx.fillStyle = "#ff5a3c"; ctx.fillRect(auf(p.x + d) - P, auf(p.y - 38), 8, 6); ctx.fillStyle = "#ffe678"; ctx.fillRect(auf(p.x + d), auf(p.y - 38), 4, 4); }
      }
      ctx.globalAlpha = s;
      z.raum.kacheln.forEach((zeile, j) => { for (let i = 0; i < zeile.length; i++) if (zeile[i] === "T") { const p = Z.bildschirm(i, j); // Fluchtwegleuchten an den Türen
        ctx.fillStyle = K; ctx.fillRect(p.x + 10, p.y + 2, 28, 14); ctx.fillStyle = "#37d67a"; ctx.fillRect(p.x + 12, p.y + 4, 24, 10);
        pixel(ctx, ["..W...", ".WWWW.", "..W...", ".W.W.."], { W: "#e9fff1" }, p.x + 17, p.y + 5); } });
      ctx.restore();
    },
    hitzefrei(Z, ctx, z, s, t) {
      const g = Z.weltGroesse(z.raum), licht = fenster(Z, z.raum);
      ctx.save();
      ctx.fillStyle = "rgba(255,150,40," + 0.1 * s + ")";
      ctx.fillRect(Z.versatz.x, Z.versatz.y, g.breite, g.hoehe);
      ctx.globalAlpha = s;
      for (const f of licht) { // Fenster mit gleißendem Himmel
        ctx.fillStyle = K; ctx.fillRect(auf(f.x) - 2, auf(f.y), 84, 40);
        ctx.fillStyle = "#e8eef2"; ctx.fillRect(auf(f.x), auf(f.y) + 2, 80, 36);
        for (const d of [4, 42]) { ctx.fillStyle = "#ffe48a"; ctx.fillRect(auf(f.x) + d, auf(f.y) + 6, 34, 28); ctx.fillStyle = "#fff8d8"; ctx.fillRect(auf(f.x) + d, auf(f.y) + 6, 34, 12); ctx.fillRect(auf(f.x) + d + 8, auf(f.y) + 20, 6, 8); }
      }
      ctx.globalAlpha = 1;
      ctx.save();
      nurBoden(Z, ctx, z.raum);
      if (Z.LICHT > 0) { // Sonnenstrahlen vom Fenster schräg in den Raum
        ctx.globalCompositeOperation = "lighter";
        licht.forEach(({ x, y }, k) => {
          const v = ctx.createLinearGradient(x, y, x + 190, y + 330), a = (0.24 + (ruhig() ? 0 : 0.05 * Math.sin(t / 40 + k * 2))) * s;
          v.addColorStop(0, "rgba(255,214,110," + a + ")"); v.addColorStop(1, "rgba(255,190,80,0)");
          ctx.fillStyle = v;
          ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x + 80, y + 14); ctx.lineTo(x + 320, y + 340); ctx.lineTo(x + 170, y + 340); ctx.closePath(); ctx.fill();
        });
        ctx.globalCompositeOperation = "source-over";
      }
      for (let k = 0; k < 26 && licht.length; k++) { // Staub im Licht
        const f = licht[k % licht.length], x = f.x + 60 + 170 * streu(k, 1), y = f.y + 60 + (250 * streu(k, 2) + (ruhig() ? 0 : t * (0.1 + 0.15 * streu(k, 3)))) % 250;
        ctx.globalAlpha = 0.55 * s * Math.abs(Math.sin(t / 40 + k));
        ctx.fillStyle = "#fff3c4";
        ctx.fillRect(auf(x + 8 * Math.sin(t / 60 + k)), auf(y), P, P);
      }
      ctx.restore();
      for (const e of z.gegner) { // schwitzende Gegner
        const p = Z.bildschirm(e.x, e.y);
        for (let k = 0; k < 2; k++) {
          const u = ((t + e.id * 23 + k * 27) % 54) / 54, seite = k ? 1 : -1;
          ctx.globalAlpha = s * (1 - u);
          pixel(ctx, TROPFEN, { b: "#5ec8f2", W: "#ffffff" }, p.x + seite * (16 + 12 * u) - 3, p.y - 52 + 26 * u * u - 8 * u);
        }
      }
      ctx.restore();
    },
    vertretung(Z, ctx, z, s, t) {
      const platz = fensterKacheln(z.raum, Z.umg), ort = platz[platz.length >> 1] || { i: z.raum.breite / 2 - 1, j: 0 }; // freie Stelle an der oberen Wand
      const ecke = Z.bildschirm(ort.i, ort.j), x = auf(ecke.x - 2), y = auf(ecke.y - 2), g = Z.weltGroesse(z.raum);
      const fach = z.ereignis.fach && Kern.THEMEN[z.ereignis.fach];
      ctx.save();
      ctx.globalAlpha = s; // Vertretungsplan an der oberen Wand
      ctx.fillStyle = K; ctx.fillRect(x, y, 132, 44);
      ctx.fillStyle = "#b9824f"; ctx.fillRect(x + 2, y + 2, 128, 40);
      ctx.fillStyle = "#fbf6e4"; ctx.fillRect(x + 8, y + 6, 116, 32);
      ctx.fillStyle = "#d9443c"; ctx.fillRect(x + 8, y + 6, 116, 12); ctx.fillRect(x + 62, y + 2, 6, 6);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 10px sans-serif"; ctx.fillText("VERTRETUNG", x + 66, y + 13);
      ctx.fillStyle = K; ctx.font = "bold 13px sans-serif"; ctx.fillText(fach ? fach.name : "", x + 66, y + 28, 110);
      for (let k = 0; k < 16 && !ruhig(); k++) { // Zettel flattern durch den Raum
        const fall = 0.5 + 0.7 * streu(k, 1), hoehe = g.hoehe + 60, yy = (streu(k, 2) * hoehe + t * fall) % hoehe - 30, xx = streu(k, 3) * g.breite + Math.sin(t / 26 + k * 2) * 34;
        ctx.globalAlpha = 0.85 * s;
        pixel(ctx, ZETTEL[Math.floor(t / 9 + k) % 4], { W: k % 3 ? "#fbf6e4" : "#cfe6f5", g: "#9aa1b5" }, xx, yy, 3);
      }
      if (z.ereignis.stufe === "laeuft" && z.ereignis.seit < 110) for (const e of z.gegner) { // „Wo bin ich hier?“
        const p = Z.bildschirm(e.x, e.y), hoch = ruhig() ? 0 : 3 * Math.sin(t / 8 + e.id);
        ctx.globalAlpha = Math.min(1, (110 - z.ereignis.seit) / 30);
        pixel(ctx, [".KKKK.", "KWWWWK", "KKKWWK", ".KWWK.", ".KKKK.", ".KWWK.", ".KKKK."], { K, W: "#ffe678" }, p.x - 6, p.y - 78 + hoch);
      }
      ctx.restore();
    },
    gewischt(Z, ctx, z, s, t) { // Seifenblasen
      if (ruhig()) return;
      const g = Z.weltGroesse(z.raum);
      ctx.save();
      for (let k = 0; k < 14; k++) {
        const u = ((t * (0.35 + 0.4 * streu(k, 1)) + streu(k, 2) * 400) % 400) / 400, x = auf(streu(k + Math.floor((t * (0.35 + 0.4 * streu(k, 1)) + streu(k, 2) * 400) / 400) * 31, 3) * g.breite + 14 * Math.sin(t / 30 + k)), y = auf(g.hoehe * (0.95 - 0.7 * u)), r = 4 + 2 * (k % 3);
        ctx.globalAlpha = 0.6 * s * Math.min(1, (1 - u) * 5);
        ctx.fillStyle = "#dff6ff";
        ctx.fillRect(x - r + P, y - r, 2 * r - 2 * P, P); ctx.fillRect(x - r + P, y + r - P, 2 * r - 2 * P, P); ctx.fillRect(x - r, y - r + P, P, 2 * r - 2 * P); ctx.fillRect(x + r - P, y - r + P, P, 2 * r - 2 * P);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(x - r + 2 * P, y - r + 2 * P, P, P);
      }
      ctx.restore();
    },
    feueralarm(Z, ctx, z, s, t) {
      const g = Z.weltGroesse(z.raum), e = z.ereignis, knapp = e.zeit ? 1 - e.rest / e.zeit : 0;
      ctx.save();
      for (let k = 0; k < 34; k++) { // Rauch sammelt sich an der Decke und sinkt mit der Zeit tiefer
        const x = (streu(k, 1) * (g.breite + 160) + (ruhig() ? 0 : t * (0.25 + 0.4 * streu(k, 2)))) % (g.breite + 160) - 80, y = -6 + streu(k, 3) * (34 + 70 * knapp), r = 18 + 22 * streu(k, 4);
        ctx.globalAlpha = (0.2 + 0.2 * knapp) * s;
        ctx.fillStyle = k % 3 ? "#6d6a7a" : "#8d8794";
        for (const [b, h] of [[1, 0.5], [0.8, 0.8], [0.5, 1]]) ctx.fillRect(auf(x - r * b), auf(y - r * h * 0.7), auf(2 * r * b), auf(2 * r * h * 0.7)); // eckige Wolken
      }
      for (let k = 0; k < 18 && !ruhig(); k++) { // Funken
        const u = ((t * (0.6 + streu(k, 5)) + k * 60) % 300) / 300;
        ctx.globalAlpha = 0.8 * s * (1 - u);
        ctx.fillStyle = k % 2 ? "#ffb04a" : "#ff6a3c";
        ctx.fillRect(auf(streu(k, 6) * g.breite + 16 * Math.sin(t / 18 + k)), auf(g.hoehe * (0.95 - 0.7 * u)), P, P);
      }
      if (Z.LICHT > 0) { // Rundumleuchte in der Mitte der oberen Wand
        const m = Z.bildschirm(z.raum.breite / 2, 0), x = m.x, y = m.y + 16;
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "lighter";
        const w = ruhig() ? 1.2 : t / 14;
        for (const d of [0, Math.PI]) {
          const v = ctx.createRadialGradient(x, y, 0, x, y, 460);
          v.addColorStop(0, "rgba(255,60,40," + 0.34 * s + ")"); v.addColorStop(1, "rgba(255,40,30,0)");
          ctx.fillStyle = v;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 460, w + d - 0.32, w + d + 0.32); ctx.closePath(); ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = s;
        pixel(ctx, ["..KKKK..", ".KRRRRK.", ".KRWRRK.", ".KRRRRK.", "KKKKKKKK", "KGGGGGGK", "KKKKKKKK"], { K, R: Math.floor(t / 14) % 2 && !ruhig() ? "#ff7a5c" : "#e0403c", W: "#ffe0d0", G: "#8d95a8" }, x - 12, y - 14, 3);
      }
      ctx.restore();
    },
  };

  // ---------- Bildschirm ----------
  let kopie = null;
  const SCHIRM = {
    feueralarm(Z, ctx, z, s, t) {
      const g = Z.groesse(z.raum), e = z.ereignis, puls = ruhig() ? 0.6 : Math.abs(Math.sin(t / 14));
      ctx.save();
      for (const [breite, a] of [[26, 0.1], [16, 0.16], [8, 0.3]]) { ctx.strokeStyle = "rgba(255,40,40," + a * puls * s + ")"; ctx.lineWidth = breite; ctx.strokeRect(breite / 2, breite / 2, g.breite - breite, g.hoehe - breite); }
      if (e.stufe === "laeuft") { // Uhr: Restzeit groß, darunter ein Balken
        const sek = Math.ceil(e.rest / Kern.TICKS_PRO_SEKUNDE), eng = sek <= 5, x = g.breite / 2 - 92, y = 66;
        ctx.globalAlpha = s;
        ctx.fillStyle = "rgba(20,10,16,0.88)"; ctx.fillRect(x, y, 184, 50);
        ctx.strokeStyle = eng && Math.floor(t / 8) % 2 ? "#ffffff" : "#ff5a46"; ctx.lineWidth = 3; ctx.strokeRect(x, y, 184, 50);
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = eng ? "#ff8a78" : "#ffffff"; ctx.font = "bold 24px sans-serif";
        ctx.fillText("Alarm 0:" + String(sek).padStart(2, "0"), g.breite / 2, y + 19);
        ctx.fillStyle = "#4a2028"; ctx.fillRect(x + 12, y + 36, 160, 6);
        ctx.fillStyle = eng ? "#ff5a46" : "#ffb04a"; ctx.fillRect(x + 12, y + 36, Math.round(160 * e.rest / e.zeit), 6);
      }
      ctx.restore();
    },
    hitzefrei(Z, ctx, z, s, t) { // flimmernde Luft: waagerechte Streifen des fertigen Bilds wandern um höchstens zwei Punkte
      if (ruhig() || typeof document === "undefined") return;
      const c = ctx.canvas, d = Z.dpr || 1, streifen = Math.round(8 * d);
      if (!kopie) kopie = document.createElement("canvas");
      if (kopie.width !== c.width || kopie.height !== c.height) { kopie.width = c.width; kopie.height = c.height; }
      const k = kopie.getContext("2d");
      k.globalCompositeOperation = "copy";
      k.drawImage(c, 0, 0);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let y = 0; y < c.height; y += streifen) {
        const v = Math.round((Math.sin(y / (21 * d) + t / 11) + 0.6 * Math.sin(y / (9 * d) - t / 7)) * 1.4 * s * d);
        if (v) ctx.drawImage(kopie, 0, y, c.width, streifen, v, y, c.width, streifen);
      }
      ctx.restore();
    },
  };
  // Name des Ereignisses groß im Bild, zwei Sekunden lang beim Betreten
  function banner(Z, ctx, z) {
    const e = z.ereignis;
    if (e.stufe !== "laeuft" || e.seit > 120) return;
    const g = Z.groesse(z.raum), farbe = { stromausfall: "#8fb4ff", feueralarm: "#ff8a78", vertretung: "#ffe678", gewischt: "#9fe6ff", hitzefrei: "#ffc04a" }[e.art];
    const u = ruhig() ? 1 : Math.min(1, e.seit / 10), y = g.hoehe * 0.3 - (1 - u) * 30;
    ctx.save();
    ctx.globalAlpha = Math.min(1, e.seit / 8, (120 - e.seit) / 25);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = 10; ctx.strokeStyle = "#101018";
    ctx.font = "bold 46px sans-serif"; ctx.strokeText(Kern.EREIGNISSE[e.art].name + "!", g.breite / 2, y); ctx.fillStyle = farbe; ctx.fillText(Kern.EREIGNISSE[e.art].name + "!", g.breite / 2, y);
    ctx.restore();
  }

  function male(ebene, Z, ctx, z) {
    const s = staerke(z.ereignis);
    if (s <= 0 || typeof ctx.createLinearGradient !== "function") return;
    const f = ebene[z.ereignis.art];
    if (f) f(Z, ctx, z, s, z.tick || 0);
  }
  return {
    staerke, lichter, pixel,
    boden: (Z, ctx, z) => male(BODEN, Z, ctx, z), welt: (Z, ctx, z) => male(WELT, Z, ctx, z),
    schirm: (Z, ctx, z) => male(SCHIRM, Z, ctx, z), banner: (Z, ctx, z) => { if (z.ereignis) banner(Z, ctx, z); },
  };
})();
if (typeof module !== "undefined") module.exports = Stimmung;
