/* Faz cartao.jpg (1200×630), a imagem que aparece quando se manda o link da app numa conversa: node scripts/fazer-cartao.js
   Usa os cartazes do menu (js/cartazes.js), a letra e a parede da própria app. */
const path = require("path"), { chromium } = require("playwright"), servir = require("./servir.js"), raiz = path.join(__dirname, "..");
const JOGOS = ["sudoku", "sueca", "bolide", "concelho", "cobra"];
(async () => {
  const s = await servir(), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "dark", serviceWorkers: "block" });
  await p.goto(s.url); await p.waitForFunction(() => window.Sala && Sala.cartazes);
  await p.evaluate(async jogos => {
    const cartaz = (id, k) => { const x = 40 + k * 226, r = [-5, 3, -2, 4, -4][k], y = [262, 238, 250, 236, 262][k]; return `<div style="position:absolute;left:${x}px;top:${y}px;width:216px;padding:8px;background:#F6F4EC;box-shadow:0 16px 34px rgba(0,0,0,.6);transform:rotate(${r}deg)"><svg viewBox="0 0 300 400" style="display:block;width:100%">${Sala.cartazes[id].d()}</svg></div>`; };
    document.documentElement.dataset.theme = "dark";
    document.body.innerHTML = `<div style="position:fixed;inset:0;overflow:hidden;background:radial-gradient(90% 90% at 50% 0,rgba(255,200,120,.30),transparent 65%),linear-gradient(rgba(4,9,26,.15),rgba(4,9,26,.45)),url(img/parede-noite.webp) 0 0/448px">
      <div style="position:absolute;left:0;right:0;top:44px;display:flex;justify-content:center;align-items:center;gap:26px"><img src="icone-senha-512.png" width="112" height="112" style="border-radius:26px;box-shadow:0 10px 24px rgba(0,0,0,.5)"><div style="color:#F6F4EC"><div style="font:700 74px/1 Jost;letter-spacing:-.02em">Sala de Espera</div><div style="font:500 31px/1.2 Jost;margin-top:10px;color:#F3D48D">Jogos curtos, um desafio novo por dia</div></div></div>${jogos.map(cartaz).join("")}</div>`;
    await Promise.all([700, 800, 500].map(w => document.fonts.load(w + " 40px Jost"))); await Promise.all([...document.images].map(i => i.decode()));
  }, JOGOS);
  await p.waitForTimeout(400); await p.screenshot({ path: path.join(raiz, "cartao.jpg"), type: "jpeg", quality: 86 });
  await b.close(); s.fechar();
})();
