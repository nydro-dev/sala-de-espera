/* Blackjack: contas da banca, aposta à vista e fim da banca. As cartas são postas no sapato, pela ordem em que saem. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";

let A;
before(async () => { A = await arranca(); });
after(() => A.fim());

/* 0 = ás, 6 = sete, 7 = oito, 9 = dez. Saem: jogador, banca, jogador, banca. */
const GANHA = [9, 9, 9, 7], BJ = [0, 9, 9, 7], PERDE = [9, 9, 7, 9];
async function mesa(cartas, o = {}) {
  const x = await pagina(A.b, A.url, { largura: 390, parado: true, semRelogio: true, ...o, guardado: { "seenHelp:blackjack": true, "seenHelp:roleta": true, casino: o.casino || {}, bj: { shoe: [...Array(100).fill(1), ...cartas.flat().reverse()] } } });
  await entra(x.p, "blackjack"); return x;
}
async function entra(p, jogo) {
  await p.evaluate(j => { location.hash = "#/" + j; }, jogo);
  await p.getByRole("button", { name: /18 anos ou mais · Entrar/ }).click();
  await p.waitForSelector(jogo === "roleta" ? "#rl-board" : "#bj-table");
}
const ficha = (p, v) => p.locator("#g-controls .chip-btn.c" + v).click();
const num = async (p, id) => +(await p.textContent(id)).replace(/\D/g, "");
const nota = (p, t) => p.waitForFunction(t => document.getElementById("bj-note").textContent.includes(t), t);

test("a aposta nova vê-se no pano, o botão avisa quando é tudo e as contas batem certo", async () => {
  const { p, c, erros } = await mesa([GANHA, BJ, PERDE]);
  await ficha(p, 25); await p.click("#bj-deal"); await p.click("#bj-stand"); await nota(p, "Ganhaste 25 fichas");
  await p.click("#bj-deal"); await nota(p, "Ganhaste 38 fichas"); /* 37,5 arredondado para cima */
  assert.equal(await p.evaluate(() => Sala.casino.balance), 1063, "sem meias fichas");
  const y = () => p.locator("#bj-deal").evaluate(e => Math.round(e.getBoundingClientRect().top)), antes = await y();
  await ficha(p, 500);
  assert.equal(await p.locator(".bj-aposta").innerText(), "525");
  assert.equal(await p.locator("#bj-hands .pcard").count(), 0, "as cartas antigas saem");
  assert.equal(await p.textContent("#bj-deal"), "Dar cartas · 525");
  assert.ok(Math.abs(await y() - antes) <= 2, "os botões não mudam de sítio");
  await ficha(p, 500); await ficha(p, 25); await ficha(p, 10);
  assert.match(await p.textContent("#bj-deal"), /^Apostar tudo · 1\D?060$/);
  await p.click("#bj-deal"); await p.click("#bj-stand");
  await p.waitForFunction(() => /Banca falida/.test(document.getElementById("modal").innerText));
  assert.match(await p.innerText("#modal"), /fichas de pico/);
  await p.evaluate(() => Sala.modal.close());
  assert.match(await p.textContent("#bj-note"), /Perdeste 1\D?060 fichas/);
  assert.equal(await num(p, "#bj-bal"), 1000);
  assert.deepEqual(erros, []); await c.close();
});

test("dar cartas antes de a ronda anterior acabar de se mostrar não fecha a banca a meio da mão", async () => {
  const { p, c, erros } = await mesa([PERDE, GANHA], { parado: false });
  await ficha(p, 500); await p.click("#bj-deal");
  await p.evaluate(() => { document.getElementById("bj-stand").click(); document.getElementById("bj-deal").click(); });
  assert.equal(await p.evaluate(() => Sala.casino.balance), 0);
  await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => document.getElementById("modal").open), false);
  await p.click("#bj-stand"); await nota(p, "Ganhaste 500 fichas");
  assert.equal(await p.evaluate(() => Sala.casino.balance), 1000);
  assert.deepEqual(erros, []); await c.close();
});

test("fechar a banca na Roleta com uma mão a meio não paga à banca nova", async () => {
  const { p, c, erros } = await mesa([GANHA]);
  await ficha(p, 500); await p.click("#bj-deal");
  await p.getByRole("button", { name: "Fechar a banca" }).click();
  assert.equal(await p.evaluate(() => document.getElementById("modal").open), false, "a meio da mão não se fecha aqui");
  await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" });
  await entra(p, "roleta");
  await p.getByRole("button", { name: "Fechar a banca" }).click();
  await p.locator("#modal").getByRole("button", { name: "Fechar a banca" }).click();
  await p.waitForFunction(() => /Banca fechada/.test(document.getElementById("modal").innerText)); await p.evaluate(() => Sala.modal.close());
  await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" });
  await entra(p, "blackjack");
  assert.equal(await p.locator("#bj-playrow").isVisible(), false);
  assert.equal(await num(p, "#bj-bal"), 1000);
  assert.deepEqual(erros, []); await c.close();
});

test("as meias fichas de uma banca antiga arredondam para cima", async () => {
  const { p, c } = await mesa([GANHA], { casino: { balance: 1062.5, peak: 1062.5, rounds: 2 } });
  assert.deepEqual(await p.evaluate(() => [Sala.casino.balance, Sala.casino.peak]), [1063, 1063]);
  await c.close();
});
