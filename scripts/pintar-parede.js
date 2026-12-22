/* Gera a parede de azulejo que fica por trás dos ecrãs (img/parede-*.webp): cada peça sai com tom,
   inclinação e reflexo próprios. Repete sem se notar a junta. Correr: node scripts/pintar-parede.js */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
/* matiz, saturação, luz e variação de luz do vidrado; cor da junta; brilho da aresta */
const PAREDES = { noite: { h: 219, s: 66, l: 25, v: 7, junta: "#0a1532", aresta: "rgba(190,215,255,.17)", brilho: .045 }, dia: { h: 216, s: 34, l: 91, v: 3.2, junta: "#c3cedf", aresta: "rgba(255,255,255,.95)", brilho: .30 } };
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const nome in PAREDES) {
    const d = await p.evaluate(P => {
      const n = 8, t = 112, c = document.createElement("canvas"); c.width = c.height = n * t; const g = c.getContext("2d");
      let e = 20261222; const r = () => { e = e + 0x6D2B79F5 | 0; let k = Math.imul(e ^ e >>> 15, 1 | e); k = k + Math.imul(k ^ k >>> 7, 61 | k) ^ k; return ((k ^ k >>> 14) >>> 0) / 4294967296; };
      g.fillStyle = P.junta; g.fillRect(0, 0, n * t, n * t);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const X = x * t + 3, Y = y * t + 3, s = t - 6, l = P.l + r() * P.v, a = r() * 6.28, m = s / 2;
        const q = g.createLinearGradient(X + m - Math.cos(a) * m, Y + m - Math.sin(a) * m, X + m + Math.cos(a) * m, Y + m + Math.sin(a) * m);
        q.addColorStop(0, `hsl(${P.h - 1 + r() * 5} ${P.s}% ${l + P.v * .8}%)`); q.addColorStop(.5, `hsl(${P.h} ${P.s + 2}% ${l}%)`); q.addColorStop(1, `hsl(${P.h + 3} ${P.s + 4}% ${l - P.v}%)`);
        g.save(); g.beginPath(); g.roundRect(X, Y, s, s, 5); g.fillStyle = q; g.fill(); g.clip();
        if (r() < .3) { g.fillStyle = `rgba(255,255,255,${P.brilho})`; g.beginPath(); g.moveTo(X, Y + s * r()); g.lineTo(X + s, Y); g.lineTo(X + s, Y + s * .5 * r()); g.lineTo(X, Y + s); g.fill(); }
        g.restore(); g.strokeStyle = P.aresta; g.lineWidth = 2; g.beginPath(); g.moveTo(X + 2, Y + s - 4); g.lineTo(X + 2, Y + 2); g.lineTo(X + s - 4, Y + 2); g.stroke();
      }
      return c.toDataURL("image/webp", .8);
    }, PAREDES[nome]);
    const f = Buffer.from(d.split(",")[1], "base64"); fs.writeFileSync(path.join(__dirname, "../img/parede-" + nome + ".webp"), f); console.log(nome, Math.round(f.length / 1024) + " KB");
  }
  await b.close();
})();
