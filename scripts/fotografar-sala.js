/* Gera as imagens paradas da sala (img/sala-*.webp) a partir da cena 3D, para os aparelhos sem 3D.
   O painel sai em branco, o relógio sem ponteiros e os tambores vazios: js/sala.js desenha-os por cima.
   Correr depois de mexer em js/sala3d.js: node scripts/fotografar-sala.js (precisa do Playwright).
   Com CHROME=1 usa o Chrome instalado e a placa gráfica, muito mais depressa. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), servir = require("./servir");
(async () => {
  const { url, fechar } = await servir(), b = await chromium.launch(process.env.CHROME ? { channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] } : { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  let falhas = 0;
  for (const [nome, w, h] of [["sala", 900, 900], ["sala-larga", 1800, 750]]) for (const [fase, hora] of [["dia", "2026-05-12T10:20:00"], ["fim", "2026-05-12T20:10:00"], ["noite", "2026-05-12T23:00:00"]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, timezoneId: "Europe/Lisbon" }); p.on("pageerror", e => { falhas++; console.error(e.message); });
    await p.addInitScript(() => localStorage.setItem("sde:settings", JSON.stringify({ sala3d: "nao" }))); await p.goto(url);
    const d = await p.evaluate(async ([hora, w, h]) => {
      const M = await import(new URL("js/sala3d.js", document.baseURI).href), S = Sala.sala, cv = document.createElement("canvas"); await document.fonts.load("900 60px Roboto"); await document.fonts.load("500 60px Roboto"); await document.fonts.load("700 60px Roboto");
      cv.style.cssText = "position:fixed;inset:0;z-index:99;width:" + w + "px;height:" + h + "px"; document.body.appendChild(cv);
      const c = M.criar(cv, S.G, { forcar: true, fotografia: true, manual: true, razao: 1, movimento: () => false, desenhaSenha() {}, vidrados: () => Array(42).fill(true), desenhaPainel: (x, s) => { x.fillStyle = "#FBFCFE"; x.fillRect(0, 0, 7 * s, 6 * s); }, lento() {} });
      c.luz(S.luzDe(new Date(hora))); c.desenhaPainel(); c.limpo(); for (let k = 0; k < 4; k++) c.passo(.5);
      return cv.toDataURL("image/webp", .84);
    }, [hora, w, h]);
    const f = Buffer.from(d.split(",")[1], "base64"); fs.writeFileSync(path.join(__dirname, "../img", nome + "-" + fase + ".webp"), f); await p.close();
    console.log(nome, fase, Math.round(f.length / 1024) + " KB");
  }
  await b.close(); fechar(); process.exit(falhas ? 1 : 0);
})();
