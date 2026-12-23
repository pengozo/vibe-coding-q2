// Entwurf Dark Mode: hängt sich an Stimmung.boden / Stimmung.welt / Bilder.holen
window.DARK = { an: true, plan: [], lampen: [], wesen: [], bild: {} };
(function () {
  const S = 2, D = window.DARK, bu = Stimmung.boden, we = Stimmung.welt, ho = Bilder.holen;
  const lade = (n) => { const i = new Image(); i.src = "dark/" + n + ".png"; D.bild[n] = i; return i; };
  D.lade = (l) => Promise.all(l.map((n) => new Promise((r) => { lade(n).onload = r; })));
  Bilder.holen = function (n, ...r) { const m = D.ersatz && D.ersatz[n]; return (D.an && m && D.bild[m]) || ho.call(Bilder, n, ...r); };
  const mal = (Z, ctx, n, x, y, a = 1) => { const b = D.bild[n]; if (!b) return; const p = Z.bildschirm(x, y); ctx.globalAlpha = a; ctx.drawImage(b, Math.round(p.x), Math.round(p.y), b.width * S, b.height * S); ctx.globalAlpha = 1; };
  Stimmung.boden = function (Z, ctx, z) { bu.call(Stimmung, Z, ctx, z); if (!D.an) return; for (const d of D.plan) if (!d.oben) mal(Z, ctx, d.n, d.x, d.y, d.a); };
  let nacht, schein;
  Stimmung.welt = function (Z, ctx, z) {
    we.call(Stimmung, Z, ctx, z); if (!D.an) return;
    for (const d of D.plan) if (d.oben) mal(Z, ctx, d.n, d.x, d.y, d.a);
    for (const w of D.wesen.slice().sort((a, b) => a.y - b.y)) { const b = D.bild[w.n], p = Z.bildschirm(w.x, w.y); ctx.fillStyle = "rgba(10,8,20,.45)"; ctx.beginPath(); ctx.ellipse(p.x, p.y, b.width * .8, 9, 0, 0, 7); ctx.fill(); ctx.save(); ctx.translate(p.x, p.y + 6); if (w.links) ctx.scale(-1, 1); ctx.drawImage(b, -b.width * S / 2, -b.height * S, b.width * S, b.height * S); ctx.restore(); }
    if (D.licht === false) return;
    const g = Z.groesse(z.raum), v = Z.versatz, T = 4, w = Math.ceil(g.breite / T), h = Math.ceil(g.hoehe / T), t = z.tick || 0;
    nacht = nacht || document.createElement("canvas"); nacht.width = w; nacht.height = h; const k = nacht.getContext("2d");
    // 1. Kühle Nachtfarbe: leicht entsättigt, blaugrün
    ctx.save(); ctx.globalCompositeOperation = "color"; ctx.fillStyle = "rgba(48,84,92,.26)"; ctx.fillRect(v.x, v.y, g.breite, g.hoehe);
    // 2. Licht je 4 x 4 Punkte gerechnet: weicher Abfall, in Stufen gerastert wie die Pixelgrafik
    const flack = (l) => l.kaputt ? [1, .2, .8, .35, 1, .9][Math.floor(t / 4) % 6] : 1;
    const quellen = D.lampen.map((l) => ({ ...l, s: (l.s || 1) * flack(l), f: l.farbe || [255, 186, 92] })).concat(z.spieler.map((s) => ({ x: s.x, y: s.y - .3, r: 4.4, s: 1, f: [255, 214, 150] })));
    const q = quellen.map((l) => { const p = Z.bildschirm(l.x, l.y); return [(p.x - v.x) / T, (p.y - v.y) / T, l.r * 64 / T, l.s, l.f]; });
    const mond = (D.mond || []).map((m) => { const p = Z.bildschirm(m.x, m.y); return [(p.x - v.x) / T, (p.y - v.y) / T]; });
    const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], ND = k.createImageData(w, h), n8 = ND.data; schein = schein || document.createElement("canvas"); schein.width = w; schein.height = h;
    const c = schein.getContext("2d"), SD = c.createImageData(w, h), s8 = SD.data, N = 9;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let hell = .2, r = 0, gr = 0, b = 0;
      for (const [X, Y, R, st, f] of q) { const e = Math.hypot(x - X, (y - Y) / .76) / R; if (e >= 1) continue; const u = (1 - e) * (1 - e) * (1 + 2 * e) * st; hell += u * .95; r += f[0] * u * .2; gr += f[1] * u * .2; b += f[2] * u * .2; }
      for (const [X, Y] of mond) { const d = y - Y, l = X + d * .5, br = 20 + d * .18; if (d < 0 || d > 62 || x < l || x > l + br) continue; const u = (1 - d / 62) * Math.min(1, (x - l) / 3, (l + br - x) / 3) * ((Math.floor((x - l) / br * 2.02) + (d < 0 ? 1 : 0)) === 1 && Math.abs((x - l) / br - .5) < .06 ? .4 : 1); hell += u * .4; r += 70 * u * .32; gr += 130 * u * .32; b += 190 * u * .32; }
      const ra = (B4[(y & 3) * 4 + (x & 3)] + .5) / 16 - .5, stufe = Math.max(0, Math.min(1, Math.round(Math.min(1, hell) * N + ra * .9) / N)), i = (y * w + x) * 4;
      n8[i] = 6; n8[i + 1] = 9; n8[i + 2] = 26; n8[i + 3] = 255 * .9 * (1 - stufe); const gl = Math.min(1, stufe * 1.1); s8[i] = Math.min(255, r) * gl; s8[i + 1] = Math.min(255, gr) * gl; s8[i + 2] = Math.min(255, b) * gl; s8[i + 3] = 255;
    }
    k.putImageData(ND, 0, 0); c.putImageData(SD, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "source-over"; ctx.drawImage(nacht, v.x, v.y, w * T, h * T);
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .75; ctx.drawImage(schein, v.x, v.y, w * T, h * T); ctx.globalAlpha = 1;
    // 4. Augen glühen auch im Dunkeln
    for (const a of (D.augen ? D.augen(z) : [])) { const p = Z.bildschirm(a.x, a.y); for (const [r, q] of [[13, .1], [8, .16]]) { ctx.fillStyle = "rgba(170,240,60," + q + ")"; ctx.beginPath(); ctx.ellipse(p.x + (a.dx || 0), p.y - a.h, r * 2, r * 1.4, 0, 0, 7); ctx.fill(); } }
    ctx.globalCompositeOperation = "source-over";
    for (const a of (D.augen ? D.augen(z) : [])) { const p = Z.bildschirm(a.x, a.y); ctx.fillStyle = "#d8ff6a"; for (const e of a.p) ctx.fillRect(Math.round(p.x + e[0] * S), Math.round(p.y + 6 + e[1] * S), e[2] * S, 2 * S); }
    // 5. Staub und Rand
    for (let n = 0; n < 60; n++) { const x = (n * 197 + t * (.15 + n % 3 * .1)) % g.breite, y = (n * 89 + t * .12 * (1 + n % 2) + 9 * Math.sin(t / 60 + n)) % g.hoehe; ctx.fillStyle = "rgba(200,215,200," + (.10 + n % 4 * .05) + ")"; ctx.fillRect(v.x + Math.round(x / 2) * 2, v.y + Math.round(y / 2) * 2, 2, 2); }
    const r = ctx.createRadialGradient(v.x + g.breite / 2, v.y + g.hoehe / 2, g.hoehe * .55, v.x + g.breite / 2, v.y + g.hoehe / 2, g.breite * .62); r.addColorStop(0, "rgba(5,5,16,0)"); r.addColorStop(1, "rgba(5,5,16,.6)"); ctx.fillStyle = r; ctx.fillRect(v.x, v.y, g.breite, g.hoehe);
    ctx.restore();
  };
})();
