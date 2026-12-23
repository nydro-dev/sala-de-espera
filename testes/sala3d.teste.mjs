/* A sala em 3D. Sem placa gráfica corre por software: é lento, por isso a janela é pequena. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina, HOJE } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const em3d = p => p.waitForFunction(() => Sala.sala.em3d && document.getElementById("m-sala").classList.contains("tem3d"), null, { timeout: 120000 });

test("abre, tira a senha e desliga-se nas definições", async () => {
  /* sair do menu com a sala ainda a carregar não deixa a placa gráfica ocupada; ao voltar, carrega-se outra vez */
  let larga; const chega = new Promise(r => { larga = r; }), abertas = () => p.evaluate(() => placas.filter(x => !x.isContextLost()).length);
  const { p, c, erros } = await pagina(A.b, A.url, { largura: 320, sala3d: "sim", parado: !process.env.CHROME, antes: p => p.route("**/js/sala3d.js", async r => { await chega; await r.continue(); }) });
  await p.evaluate(() => { const g = HTMLCanvasElement.prototype.getContext; window.placas = []; HTMLCanvasElement.prototype.getContext = function (t, ...r) { const x = g.call(this, t, ...r); if (x && /webgl/.test(t) && !placas.includes(x)) placas.push(x); return x; }; location.hash = "#/minas"; });
  await p.locator("#v-game").waitFor({ state: "visible" }); larga(); await p.waitForTimeout(3000); assert.equal(await abertas(), 0); await p.evaluate(() => { location.hash = ""; });
  await em3d(p); assert.equal(await abertas(), 1); await p.getByRole("button", { name: "Tirar a senha de hoje" }).click();
  await p.locator(".daily .dn").waitFor({ timeout: 60000 });
  await p.evaluate(() => { location.hash = "#/minas"; }); await p.locator("#v-game").waitFor({ state: "visible" });
  await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" });
  assert.equal(await p.evaluate(() => Sala.sala.em3d), true);
  await p.evaluate(() => Sala.sala.mudaModo("nao")); assert.equal(await p.evaluate(() => Sala.sala.em3d), false);
  assert.equal(await p.locator(".sl3-f-painel").isVisible(), true);
  assert.deepEqual(erros, []); await c.close();
});

test("o azulejo de hoje assenta", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura: 320, sala3d: "sim", parado: !process.env.CHROME, guardado: { senha: HOJE, painelAntigo: true, painel: { [HOJE]: { minas: 2 } } } });
  await em3d(p); await p.waitForFunction(d => JSON.parse(localStorage.getItem("sde:painelVisto") || "{}").ds === d, HOJE, { timeout: 60000 });
  assert.deepEqual(erros, []); await c.close();
});

test("se a placa gráfica falhar a meio da senha, a sala volta à imagem parada e a senha sai na mesma", async () => {
  const { p, c } = await pagina(A.b, A.url, { largura: 320, sala3d: "sim", parado: !process.env.CHROME });
  await em3d(p); await p.evaluate(() => { const g = document.querySelector(".sl3-3d").getContext("webgl2"); g.getExtension("WEBGL_lose_context").loseContext(); Sala.sala.tirar(); });
  await p.locator(".daily .dn").waitFor({ timeout: 30000 }); await p.waitForFunction(() => !Sala.sala.em3d);
  assert.equal(await p.evaluate(() => localStorage.getItem("sde:sala3dLenta")), null); await c.close();
});

test("a entrada não mostra manchas brancas", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura: 320 });
  const brancos = await p.evaluate(async () => {
    const M = await import(new URL("js/sala3d.js", document.baseURI).href), S = Sala.sala, cv = document.createElement("canvas"); cv.style.cssText = "position:fixed;inset:0;width:320px;height:390px"; document.body.appendChild(cv);
    const cena = M.criar(cv, S.G, { forcar: true, manual: true, razao: .6, movimento: () => true, desenhaSenha() {}, desenhaPainel() {}, vidrados: () => Array(42).fill(null), lento() {} });
    cena.luz(S.luzDe(new Date("2026-12-22T17:06:00"))); cena.entrar(); const t = document.createElement("canvas"), x = t.getContext("2d"); t.width = cv.width; t.height = cv.height;
    return [.9, .6, .6, .7, 1.2].map(dt => { cena.passo(dt); x.drawImage(cv, 0, 0); const q = x.getImageData(0, 0, t.width, t.height).data; let n = 0; for (let i = 0; i < q.length; i += 4) if (Math.min(q[i], q[i + 1], q[i + 2]) > 235) n++; return n / (q.length / 4); });
  });
  assert.ok(Math.max(...brancos) < .002, "brancos: " + brancos.map(n => (n * 100).toFixed(2) + " %").join(", ")); assert.deepEqual(erros, []); await c.close();
});
