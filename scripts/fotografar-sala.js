/* Gera as imagens paradas da sala (img/sala-*.webp) a partir da cena 3D, para os aparelhos sem 3D.
   Correr depois de mexer em js/sala3d.js: node scripts/fotografar-sala.js (precisa do Playwright). */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), servir = require("./servir");
(async () => {
  const { url, fechar } = await servir(), b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [nome, w, h] of [["sala", 900, 750], ["sala-larga", 1680, 700]]) for (const [fase, hora] of [["dia", "2026-05-12T10:20:00"], ["fim", "2026-05-12T20:10:00"], ["noite", "2026-05-12T23:00:00"]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, timezoneId: "Europe/Lisbon" }); p.on("pageerror", e => console.error(e.message));
    await p.goto(url);
    const d = await p.evaluate(async ([hora, w, h]) => {
      const M = await import(new URL("js/sala3d.js", document.baseURI).href), P = Sala.painel, S = Sala.sala, cv = document.createElement("canvas");
      cv.style.cssText = "position:fixed;inset:0;z-index:99;width:" + w + "px;height:" + h + "px"; document.body.appendChild(cv);
      const c = M.criar(cv, S.G, { painel: P, forcar: true, fotografia: true, movimento: () => false, epoca: null, rua: S.rua, mostrador: S.mostrador, desenhaLed: (x, a, b) => { x.fillStyle = "#060A14"; x.fillRect(0, 0, a, b); }, desenhaSenha() {}, desenhaPainel: (x, s) => { for (let k = 0; k < 42; k++) P.liso(x, (k % 7) * s, Math.floor(k / 7) * s, s, k); }, lento() {} });
      c.luz(S.luzDe(new Date(hora))); c.desenhaPainel(); c.desenhaLed(); c.semPonteiros();
      await new Promise(r => setTimeout(r, 1500)); c.pede(); await new Promise(r => setTimeout(r, 1500));
      return cv.toDataURL("image/webp", .8);
    }, [hora, w, h]);
    fs.writeFileSync(path.join(__dirname, "../img", nome + "-" + fase + ".webp"), Buffer.from(d.split(",")[1], "base64")); await p.close();
    console.log(nome, fase);
  }
  await b.close(); fechar();
})();
