/* Gera as imagens paradas da sala (img/sala-*.webp) a partir da cena 3D, para os aparelhos sem 3D.
   O painel sai em branco, o relógio sem ponteiros e os tambores vazios: js/sala.js desenha-os por cima.
   As do Natal vão para img/natal/: a sala enfeitada, sem os Reis nem o Menino, e cada um deles numa folha
   transparente do mesmo tamanho, porque mudam com os dias.
   Correr depois de mexer em js/sala3d.js, js/natal3d.js ou js/presepio3d.js: node scripts/fotografar-sala.js (precisa do
   Playwright). Aceita filtros, por exemplo "natal sala-larga noite" ou "normal dia".
   Com CHROME=1 usa o Chrome instalado e a placa gráfica, muito mais depressa. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), servir = require("./servir");
const so = process.argv.slice(2);
(async () => {
  const { url, fechar } = await servir(), b = await chromium.launch(process.env.CHROME ? { channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] } : { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  let falhas = 0;
  const NORMAL = { nome: "normal", pasta: "img", formatos: [["sala", 900, 1125], ["sala-larga", 1800, 750]], fases: [["dia", "2026-05-12T10:20:00"], ["fim", "2026-05-12T20:10:00"], ["noite", "2026-05-12T23:00:00"]] };
  const NATAL = { nome: "natal", pasta: "img/natal", formatos: [["sala", 900, 1125], ["sala-larga", 1800, 818]], fases: [["dia", "2026-12-25T12:30:00"], ["fim", "2026-12-25T16:50:00"], ["noite", "2026-12-25T21:00:00"]],
    folhas: [["reis-caminho", { menino: false, reis: .46 }], ["reis-perto", { menino: false, reis: .78 }], ["reis-chegada", { menino: false, reis: 1 }], ["menino", { menino: true, reis: null }]] };
  for (const epoca of [NORMAL, NATAL]) for (const [nome, w, h] of epoca.formatos) for (const [fase, hora] of epoca.fases) {
    if (!so.every(q => [epoca.nome, nome, fase].includes(q))) continue;
    const p = await b.newPage({ viewport: { width: w, height: h }, timezoneId: "Europe/Lisbon" }); p.on("pageerror", e => { falhas++; console.error(e.message); });
    await p.addInitScript(() => localStorage.setItem("sde:settings", JSON.stringify({ sala3d: "nao" }))); await p.goto(url);
    const r = await p.evaluate(async ([hora, w, h, folhas]) => {
      Sala.agora = () => new Date(hora); /* a página decide pela hora se é Natal */
      const M = await import(new URL("js/sala3d.js", document.baseURI).href), N = folhas && await import(new URL("js/natal3d.js", document.baseURI).href), S = Sala.sala, cv = document.createElement("canvas"); await document.fonts.load("900 60px Jost"); await document.fonts.load("500 60px Jost"); await document.fonts.load("700 60px Jost");
      cv.style.cssText = "position:fixed;inset:0;z-index:99;width:" + w + "px;height:" + h + "px"; document.body.appendChild(cv); S.G.natal = !!folhas;
      const c = M.criar(cv, S.G, { forcar: true, fotografia: true, manual: true, razao: 1, natal: N, movimento: () => false, desenhaSenha() {}, vidrados: () => Array(42).fill(true), desenhaPainel: (x, s) => { x.fillStyle = "#FBFCFE"; x.fillRect(0, 0, 7 * s, 6 * s); }, lento() {} });
      const t = document.createElement("canvas"); t.width = w; t.height = h; const x = t.getContext("2d", { willReadFrequently: true }), le = () => { x.drawImage(cv, 0, 0); return x.getImageData(0, 0, w, h); }, webp = () => t.toDataURL("image/webp", .84);
      c.luz(S.luzDe(new Date(hora))); c.desenhaPainel(); c.limpo(); if (N) c.estadoNatal({ menino: false, reis: null }); for (let k = 0; k < 4; k++) c.passo(.5);
      const base = le(), saem = [["", webp()]];
      /* Uma folha guarda só o que muda na imagem quando a figura lá está: ela, a sombra e o reflexo, com a borda esbatida. */
      for (const [nome, estado] of folhas || []) {
        c.estadoNatal(estado); c.passo(0); c.passo(0); const f = le(), A = base.data, B = f.data, n = w * h; let m = new Float32Array(n), q = new Float32Array(n);
        for (let i = 0; i < n; i++) { const j = i * 4, d = Math.max(Math.abs(A[j] - B[j]), Math.abs(A[j + 1] - B[j + 1]), Math.abs(A[j + 2] - B[j + 2])); m[i] = d > 5 ? 1 : 0; }
        /* Alarga e esbate a máscara: médias móveis na horizontal e na vertical. */
        const media = (de, para, passo, linhas, compr, salto, R) => { for (let l = 0; l < linhas; l++) { let s = 0; const o = l * salto; for (let k = -R; k < compr; k++) { if (k + R < compr) s += de[o + (k + R) * passo]; if (k - R - 1 >= 0) s -= de[o + (k - R - 1) * passo]; if (k >= 0) para[o + k * passo] = s / (2 * R + 1); } } };
        const esbate = R => { media(m, q, 1, h, w, w, R); media(q, m, w, w, h, 1, R); };
        esbate(3); for (let i = 0; i < n; i++) m[i] = m[i] > .10 ? 1 : 0; esbate(4); for (let i = 0; i < n; i++) { const a = Math.max(0, Math.min(1, (m[i] - .25) / .6)); B[i * 4 + 3] = Math.round(a * 255); if (!a) B[i * 4] = B[i * 4 + 1] = B[i * 4 + 2] = 0; }
        x.clearRect(0, 0, w, h); x.putImageData(f, 0, 0); saem.push(["-" + nome, webp()]); x.clearRect(0, 0, w, h);
      }
      return saem;
    }, [hora, w, h, epoca.folhas || null]);
    fs.mkdirSync(path.join(__dirname, "..", epoca.pasta), { recursive: true });
    for (const [folha, d] of r) { const f = Buffer.from(d.split(",")[1], "base64"); fs.writeFileSync(path.join(__dirname, "..", epoca.pasta, nome + "-" + fase + folha + ".webp"), f); console.log(epoca.pasta + "/" + nome + "-" + fase + folha, Math.round(f.length / 1024) + " KB"); }
    await p.close();
  }
  await b.close(); fechar(); process.exit(falhas ? 1 : 0);
})();
