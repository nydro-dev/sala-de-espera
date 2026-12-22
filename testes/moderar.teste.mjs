/* Denunciar no separador Online e decidir em moderar.html, com o servidor a fingir (o verdadeiro é testado em api.teste.mjs). */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const transborda = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const responde = (r, status, d) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(d) });
const linha = (pos, alcunha, o) => ({ pos, alcunha, oculta: false, eu: false, pontos: 600 - pos, tempo: 60 + pos, ...o });
const lista = [linha(1, "WWWWWWWWWWWWWWWW"), linha(2, "D'Arc"), linha(3, "Alcunha oculta", { oculta: true }), linha(4, "Alcunha oculta", { oculta: true, eu: true })];

test("separador Online: denunciar, e o aviso a quem tem a alcunha oculta", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { online: { alcunha: "Eu", sessao: "x".repeat(43) } } }), denuncias = [];
  await p.route("**/api/**", r => {
    const u = r.request().url();
    if (u.includes("/denuncia")) { denuncias.push(r.request().postDataJSON()); return responde(r, 201, { ok: true }); }
    return responde(r, 200, { lista, eu: null, total: 4, oculta: true });
  });
  await p.evaluate(() => Sala.showRanking("sudoku", "easy", null, "online"));
  await p.locator("[data-den]").first().waitFor();
  assert.equal(await p.locator("[data-den]").count(), 2, "nem a própria nem as ocultas");
  assert.ok(await p.getByText("A tua alcunha foi ocultada").isVisible());
  assert.ok(await p.evaluate(() => { const b = document.getElementById("modal-body"); return b.scrollWidth - b.clientWidth; }) <= 0, "a tabela passa da janela");
  await p.getByRole("button", { name: "Denunciar a alcunha D'Arc" }).click();
  await p.getByRole("button", { name: "Cancelar" }).click(); await p.locator("[data-den]").first().waitFor(); assert.equal(denuncias.length, 0);
  await p.getByRole("button", { name: "Denunciar a alcunha D'Arc" }).click();
  await p.getByRole("button", { name: "Denunciar", exact: true }).click();
  await p.locator("[data-den]").first().waitFor(); assert.deepEqual(denuncias, [{ alcunha: "D'Arc" }]);
  assert.deepEqual(erros, []); await c.close();
});

test("separador Online: sem sessão não há botões de denúncia", async () => {
  const { p, c } = await pagina(A.b, A.url);
  await p.route("**/api/**", r => responde(r, 200, { lista: lista.slice(0, 2), eu: null, total: 2 }));
  await p.evaluate(() => Sala.showRanking("sudoku", "easy", null, "online"));
  await p.getByText("D'Arc").waitFor(); assert.equal(await p.locator("[data-den]").count(), 0); await c.close();
});

test("moderar.html: chave, listas e decisões", async () => {
  const c = await A.b.newContext({ viewport: { width: 375, height: 812 }, locale: "pt-PT" }), p = await c.newPage(), pedidos = [];
  let denunciadas = [{ alcunha: "<b>Mau</b>", n: 3, ultima: "2026-12-22 10:00:00" }];
  await p.route("**/api/moderar", r => {
    const q = r.request();
    if (q.headers().authorization !== "Bearer certa") return responde(r, 401, { erro: "Chave errada." });
    if (q.method() === "POST") { pedidos.push(q.postDataJSON()); denunciadas = []; return responde(r, 200, { ok: true }); }
    return responde(r, 200, { denunciadas, ocultas: [{ alcunha: "Oculto", conta: true, quando: "2026-12-21 10:00:00" }], bloqueadas: [{ alcunha: "piornome", quando: "2026-12-20 10:00:00" }] });
  });
  await p.goto(A.url + "moderar.html");
  await p.locator("#chave").fill("errada"); await p.getByRole("button", { name: "Entrar" }).click();
  await p.getByText("Chave errada.").waitFor(); assert.equal(await p.locator("#painel").isVisible(), false);
  await p.locator("#chave").fill("certa"); await p.getByRole("button", { name: "Entrar" }).click();
  await p.getByText("<b>Mau</b>").waitFor(); assert.ok(await p.getByText("3 denúncias").isVisible()); assert.ok(await transborda(p) <= 0);
  assert.equal(await p.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]).includes("certa")), false, "a chave não fica guardada");
  let aceita = false; p.on("dialog", d => aceita ? d.accept() : d.dismiss());
  await p.getByRole("button", { name: "Remover conta: <b>Mau</b>" }).click(); assert.equal(pedidos.length, 0, "remover pede confirmação");
  await p.getByRole("button", { name: "Ocultar: <b>Mau</b>" }).click(); await p.getByText("Alcunha ocultada.").waitFor();
  assert.ok(await p.getByText("Não há denúncias por decidir.").isVisible());
  aceita = true; await p.locator("#alcunha").fill("Outro"); await p.locator("#outra").getByRole("button", { name: "Remover conta" }).click();
  await p.getByText("Conta removida e alcunha bloqueada.").waitFor();
  assert.deepEqual(pedidos, [{ acao: "ocultar", alcunha: "<b>Mau</b>" }, { acao: "remover", alcunha: "Outro" }]); await c.close();
});

test("abrir outra página não a guarda no lugar da app sem rede", async () => {
  const { p, c } = await pagina(A.b, A.url, { sw: true });
  await p.waitForFunction(async () => { await navigator.serviceWorker.ready; return !!navigator.serviceWorker.controller; }, null, { timeout: 60000 });
  await p.goto(A.url + "moderar.html"); await p.waitForTimeout(500);
  await c.setOffline(true); await p.goto(A.url); await p.waitForFunction(() => window.Sala && document.querySelector(".mn-tile")); await c.close();
});
