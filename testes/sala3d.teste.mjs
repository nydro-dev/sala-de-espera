/* A sala em 3D. Sem placa gráfica corre por software: é lento, por isso a janela é pequena. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina, HOJE } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const em3d = p => p.waitForFunction(() => Sala.sala.em3d && document.getElementById("m-sala").classList.contains("tem3d"), null, { timeout: 120000 });

test("abre, tira a senha e desliga-se nas definições", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura: 320, sala3d: "sim", parado: !process.env.CHROME });
  await em3d(p); await p.getByRole("button", { name: "Tirar a senha de hoje" }).click();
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
