/* O menu e todos os jogos abrem sem erros, a 375 e a 1280 px, em claro e em escuro. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const transborda = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const largura of [375, 1280]) for (const tema of ["light", "dark"]) test(`menu e jogos a ${largura} px, ${tema}`, async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura, tema });
  assert.ok(await transborda(p) <= 0, "o menu passa da largura do ecrã");
  const jogos = await p.evaluate(() => Sala.games.filter(g => g.ready).map(g => ({ id: g.id, casino: g.rankAs === "casino" })));
  assert.ok(jogos.length >= 10);
  for (const g of jogos) {
    await p.evaluate(id => { localStorage.setItem("sde:seenHelp:" + id, "true"); location.hash = "#/" + id; }, g.id);
    if (g.casino) await p.getByRole("button", { name: /18 anos ou mais · Entrar/ }).click();
    await p.locator("#v-game").waitFor({ state: "visible" });
    assert.ok(await p.evaluate(() => document.getElementById("g-board").childElementCount) > 0, g.id + " sem tabuleiro");
    assert.ok(await transborda(p) <= 0, g.id + " passa da largura do ecrã");
    await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" });
  }
  assert.deepEqual(erros, []); await c.close();
});
