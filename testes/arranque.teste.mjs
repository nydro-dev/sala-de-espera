/* O arranque: o que o menu pede, o que só chega com cada jogo, e a cópia guardada que abre sem perguntar nada ao servidor. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const PESADOS = /js\/data\/(concelhos|validas)/, visto = Object.fromEntries(["palavras", "concelho", "soli", "minas", "sudoku", "dobra"].map(g => ["seenHelp:" + g, true]));
const vai = (p, h) => p.evaluate(h => { location.hash = h; }, h);

test("o menu abre sem as listas de palavras nem os contornos; cada jogo traz os seus, uma vez", async () => {
  const { p, c, erros, pedidos } = await pagina(A.b, A.url, { guardado: { ...visto, passaporte: { 0: ["2026-12-20", 2, 0] } } }), pesados = () => pedidos.filter(u => PESADOS.test(u)).length;
  assert.equal(pesados(), 0); assert.match(await p.locator('.mn-tile[data-g="concelho"]').textContent(), /1 de 308/, "o menu conta os carimbos sem os contornos");
  await vai(p, "#/palavras"); await p.locator("#w-grid").waitFor(); assert.equal(pesados(), 4);
  await vai(p, "#/concelho"); await p.locator(".cc-painel").waitFor(); assert.equal(pesados(), 5);
  await vai(p, "#/palavras"); await p.locator("#w-grid").waitFor(); assert.equal(pesados(), 5); assert.deepEqual(erros, []); await c.close();
});

test("se as listas não chegarem, o jogo diz porquê e deixa tentar outra vez; quem sai a meio fica no menu", async () => {
  const { p, c } = await pagina(A.b, A.url, { guardado: visto }); await p.route(PESADOS, r => r.abort());
  await vai(p, "#/palavras"); await p.getByText("Não foi possível abrir o jogo.").waitFor(); await p.unroute(PESADOS);
  await p.getByRole("button", { name: "Tentar outra vez" }).click(); await p.locator("#w-grid").waitFor();
  let solta; const preso = new Promise(r => { solta = r; }); await p.route(PESADOS, async r => { await preso; await r.continue(); });
  await vai(p, "#/concelho"); await p.getByText("A abrir…").waitFor(); await vai(p, ""); await p.locator("#v-menu").waitFor(); solta(); await p.waitForFunction(() => window.SALA_CONCELHOS);
  assert.equal(await p.locator("#v-game").isVisible(), false); assert.equal(await p.locator(".cc-painel").count(), 0); await c.close();
});

test("um duelo antigo com uma palavra que não existe volta ao menu", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { ...visto, "duelPass:off": true } });
  const h = await p.evaluate(() => { const o = { d: "livre", b: "xzxzx", n: "Ana", s: 0, t: 9, p: 0, w: 0 }; return "#/duelo/palavras/" + Sala.duel.encode("palavras", o); });
  await vai(p, h); await p.getByText("Este duelo não traz uma palavra que exista.").waitFor(); await p.locator("#v-menu").waitFor(); assert.deepEqual(erros, []); await c.close();
});

test("à segunda visita a app abre da cópia guardada, sem voltar a pedir os ficheiros", async () => {
  const { p, c } = await pagina(A.b, A.url, { sw: true }); await p.clock.runFor(4000);
  await p.waitForFunction(async () => { await navigator.serviceWorker.ready; return !!navigator.serviceWorker.controller; }, null, { timeout: 60000 });
  let n = 0; await c.route("**/*", r => { if (/\.(js|css|html|woff2)$|\/$/.test(new URL(r.request().url()).pathname) && r.request().serviceWorker() && !/sw\.js$/.test(r.request().url())) n++; return r.continue(); });
  await p.reload(); await p.waitForFunction(() => window.Sala && document.querySelector(".mn-tile")); await p.waitForTimeout(600); assert.equal(n, 0); await c.close();
});

test("a página que não existe e o cartão do link vão com a publicação", () => {
  const sh = fs.readFileSync("scripts/publicar.sh", "utf8"), html = fs.readFileSync("index.html", "utf8");
  for (const f of ["404.html", "robots.txt", "cartao.jpg"]) { assert.ok(fs.existsSync(f), f); assert.ok(sh.includes(f), f); }
  assert.match(html, /og:image" content="https:\/\/saladeespera\.pages\.dev\/cartao\.jpg"/); assert.match(fs.readFileSync("sw.js", "utf8"), /CONTEUDO = "";/, "o resumo só se escreve ao publicar");
});

test("ao voltar de um jogo, o menu está onde ficou", async () => {
  const { p, c } = await pagina(A.b, A.url, { guardado: visto, parado: true }); const t = p.locator('.mn-tile[data-g="dobra"]'); await t.scrollIntoViewIfNeeded(); const y = await p.evaluate(() => scrollY); assert.ok(y > 300);
  await t.click(); await p.locator("#t-board").waitFor(); assert.equal(await p.evaluate(() => scrollY), 0); await p.locator("#g-back").click(); await p.locator("#v-menu").waitFor();
  assert.ok(Math.abs(await p.evaluate(() => scrollY) - y) < 3); await c.close();
});

test("Solitário só com o teclado, e as cartas tapadas não se denunciam", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura: 1280, guardado: visto }); await vai(p, "#/soli"); await p.locator(".sl-card").first().waitFor();
  const nomes = await p.locator(".sl-card.back").evaluateAll(l => [...new Set(l.map(n => n.getAttribute("aria-label")))]); assert.deepEqual(nomes, ["Carta tapada"]);
  await p.keyboard.press("ArrowRight"); assert.equal(await p.locator(".sl-board .cur").count(), 1); assert.match(await p.locator("#sl-voz").textContent(), / de (espadas|copas|ouros|paus), coluna 1$/);
  await p.keyboard.press("ArrowUp"); assert.equal(await p.locator("#sl-voz").textContent(), "Carta tapada"); await p.keyboard.press("Enter"); assert.equal(await p.locator("#sl-moves").textContent(), "1", "Enter no baralho vira cartas");
  await p.keyboard.press("ArrowRight"); assert.match(await p.locator("#sl-voz").textContent(), / de /); await p.keyboard.press("ArrowRight"); assert.equal(await p.locator("#sl-voz").textContent(), "Fundação vazia"); await p.keyboard.press("ArrowDown"); assert.match(await p.locator("#sl-voz").textContent(), /coluna 4$/);
  assert.deepEqual(erros, []); await c.close();
});

test("cada casa do Sudoku, das Minas e da Dobra diz o que tem", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura: 1280, guardado: visto });
  await vai(p, "#/sudoku"); await p.locator(".sc.sel").waitFor(); assert.equal(await p.locator('.sc[tabindex="0"]').count(), 1);
  await p.locator('.sc[tabindex="0"]').focus(); await p.keyboard.press("ArrowDown"); assert.match(await p.evaluate(() => document.activeElement.getAttribute("aria-label")), /^Linha 2, coluna/, "o foco anda com a casa escolhida");
  await vai(p, "#/minas"); await p.locator(".mc").first().waitFor(); assert.equal(await p.locator(".mc").first().getAttribute("aria-label"), "Linha 1, coluna 1, tapada");
  await p.keyboard.press("ArrowUp"); await p.keyboard.press("f"); assert.match(await p.evaluate(() => document.activeElement.getAttribute("aria-label")), /, bandeira$/); await p.keyboard.press("ArrowLeft"); await p.keyboard.press(" "); assert.match(await p.evaluate(() => document.activeElement.getAttribute("aria-label")), /, (aberta|\d minas? à volta)$/);
  await vai(p, "#/dobra"); await p.locator("#t-board").waitFor(); assert.match(await p.locator("#t-board").getAttribute("aria-label"), /^Tabuleiro\. Linha 1: .*2/); assert.deepEqual(erros, []); await c.close();
});

test("um link cortado não deixa a página em branco", async () => {
  for (const [h, texto] of [["#/importar/%", "Isto não parece um código de progresso"], ["#/mesa/%", null], ["#/amigo/%", null], ["#/d/%", "Duelo inválido"]]) {
    const { p, c, erros } = await pagina(A.b, A.url, { caminho: h }); assert.equal(await p.locator("#v-menu").isVisible(), true, h);
    if (texto) await p.getByText(texto).first().waitFor(); assert.deepEqual(erros, [], h); await c.close();
  }
});

test("ranking: um resultado que chega enquanto outro vai a caminho não se perde", async () => {
  const enviados = []; let solta; const preso = new Promise(r => { solta = r; });
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { online: { alcunha: "Eu", sessao: "x".repeat(43) } }, api: async r => {
    if (!r.request().url().includes("/resultado")) return r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    enviados.push(r.request().postDataJSON().seed); if (enviados.length === 1) await preso;
    return r.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ pontos: 9, ganhou: true, pos: 1, total: 1 }) });
  } });
  const joga = s => p.evaluate(s => Sala.online.submit({ game: "sudoku", diff: "easy", time: 90, online: { seed: s } }), s);
  await joga("aaaa"); while (!enviados.length) await new Promise(r => setTimeout(r, 50)); await p.clock.runFor(1000); await joga("bbbb"); solta();
  await p.waitForFunction(() => !JSON.parse(localStorage.getItem("sde:online:fila") || "[]").length); assert.deepEqual(enviados, ["aaaa", "bbbb"]); assert.deepEqual(erros, []); await c.close();
});

test("um aviso que vem de trás espera que se leia o que está à vista; a resposta a um toque aparece logo", async () => {
  /* Visto num ensaio no GitHub: "Desafio enviado" ficava um décimo de segundo no ecrã, tapado por "O teu progresso fica agora guardado na conta". */
  const { p, c, erros } = await pagina(A.b, A.url), diz = (...a) => p.evaluate(a => Sala.toast(...a), a), passa = ms => p.clock.runFor(ms), ve = async t => assert.equal(await p.evaluate(() => { const e = document.getElementById("toast"); return e.classList.contains("show") ? e.textContent : ""; }), t);
  await passa(3000); await p.clock.pauseAt(await p.evaluate(() => Date.now() + 100));
  await diz("Desafio enviado.", 3000); await diz("Progresso guardado.", 4000, true); await diz("Uma peça nova.", 2000, true); await diz("Progresso guardado.", 4000, true); await ve("Desafio enviado.");
  await passa(2900); await ve("Desafio enviado."); await passa(500); await ve("Progresso guardado.");
  await diz("Escolhe um amigo.", 1000); await ve("Escolhe um amigo."); await passa(1400); await ve("Progresso guardado."); /* tapado antes de se ler, volta */
  await passa(3900); await diz("Copiado.", 1000); await ve("Copiado."); await passa(1400); await ve("Uma peça nova."); /* já lido, não volta */
  await passa(2400); await ve(""); await diz("Ranking.", 1000, true); await ve("Ranking."); await passa(1100); await ve(""); assert.deepEqual(erros, []); await c.close();
});

test("um aviso que perdeu o sentido enquanto esperava pela sua vez já não se mostra", async () => {
  const { p, c, erros } = await pagina(A.b, A.url), passa = ms => p.clock.runFor(ms), ve = async t => assert.equal(await p.evaluate(() => { const e = document.getElementById("toast"); return e.classList.contains("show") ? e.textContent : ""; }), t);
  await passa(3000); await p.clock.pauseAt(await p.evaluate(() => Date.now() + 100));
  await p.evaluate(() => { const fora = () => window.fora; window.fora = true; Sala.toast("Link copiado.", 2000); for (const n of ["Ana", "Bento", "Carla"]) Sala.toast(n + " entrou na sala.", 3000, fora); Sala.toast("Progresso guardado.", 1000, true); });
  await ve("Link copiado."); await passa(2400); await ve("Ana entrou na sala."); await p.evaluate(() => { window.fora = false; }); await passa(3300); await ve("Progresso guardado."); /* o Bento e a Carla já não se anunciam */
  await passa(1400); await ve(""); await p.evaluate(() => Sala.toast("Dário entrou na sala.", 3000, () => window.fora)); await ve(""); await p.evaluate(() => Sala.toast("Copiado.", 1000)); await ve("Copiado."); await passa(1400); await ve(""); assert.deepEqual(erros, []); await c.close();
});

test("o servidor arranca sem fazer a linha ideal do Rali, que só serve aos pilotos da casa", async () => {
  await import(new URL("../js/logic/base.js", import.meta.url)); const L = globalThis.SalaLogica;
  await import(new URL("../js/data/rali.js", import.meta.url)); await import(new URL("../js/logic/rali.js", import.meta.url));
  let n = 0; const ideal = L.rali.ideal; L.rali.ideal = () => { n++; return ideal(); };
  await import(new URL("../server/lib/validar.js", import.meta.url)); assert.equal(n, 0); L.rali.ideal = ideal;
});
