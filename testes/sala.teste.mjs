/* A sala do menu sem 3D: senha, azulejo do dia, painel, botões, movimento reduzido e definições. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina, HOJE } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const guardado = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("sde:" + k)), k);

test("tirar a senha mostra o talão e fica guardada", async () => {
  const { p, c, erros } = await pagina(A.b, A.url);
  assert.equal(await p.locator(".sl3-f-talao").isVisible(), false);
  await p.getByRole("button", { name: "Tirar a senha de hoje" }).click();
  await p.locator(".daily .dn").waitFor();
  const n = await p.locator(".daily .dn").textContent(); assert.match(n, /^A\d{3}$/);
  assert.equal(await guardado(p, "senha"), HOJE); assert.equal(await p.locator(".daily .dg").count(), 4);
  assert.equal(await p.locator(".sl3-f-talao").isVisible(), true);
  await p.reload(); await p.locator(".daily .dn").waitFor(); assert.equal(await p.locator(".daily .dn").textContent(), n);
  assert.deepEqual(erros, []); await c.close();
});

test("um desafio feito assenta o azulejo de hoje e abre no painel", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { senha: HOJE } });
  await p.evaluate(d => { location.hash = "#/sudoku"; Sala.daily.save("sudoku", { date: d, won: true, score: 900, time: 300, extra: null }); location.hash = ""; }, HOJE);
  await p.waitForFunction(d => JSON.parse(localStorage.getItem("sde:painelVisto") || "{}").ds === d, HOJE);
  assert.deepEqual((await guardado(p, "painel"))[HOJE], { sudoku: 2 });
  await p.getByRole("button", { name: /O teu painel do mês/ }).click();
  assert.match(await p.locator(".pn-info").textContent(), /1 azulejo assente/);
  await p.getByRole("button", { name: "Partilhar painel" }).waitFor();
  assert.deepEqual(erros, []); await c.close();
});

/* No Natal há mais um botão, o do presépio, e nos ecrãs largos a câmara é outra. */
for (const [hora, botoes, epoca] of [[HOJE + "T10:30:00", 3, "no Natal"], ["2026-05-12T10:30:00", 2, "no resto do ano"]]) for (const largura of [375, 768, 1280]) test(`botões e telas dentro da sala a ${largura} px, ${epoca}`, async () => {
  const { p, c } = await pagina(A.b, A.url, { largura, hora, guardado: { senha: hora.slice(0, 10) } });
  const m = await p.evaluate(() => { const q = document.getElementById("m-sala").getBoundingClientRect(), r = s => [...document.querySelectorAll(s)].map(e => { const b = e.getBoundingClientRect(); return { l: b.left - q.left, t: b.top - q.top, d: q.right - b.right, e: q.bottom - b.bottom, w: b.width, h: b.height }; }); return { botoes: r(".sl3-b:not([hidden])"), telas: r(".sl3-f") }; });
  assert.equal(m.botoes.length, botoes); assert.equal(m.telas.length, 4);
  for (const x of [...m.botoes, ...m.telas]) assert.ok(Math.min(x.l, x.t, x.d, x.e) >= 0, JSON.stringify(x));
  for (const x of m.botoes) assert.ok(x.w >= 44 && x.h >= 44, "botão pequeno demais");
  /* A tela do painel tem de cair dentro do botão do painel. */
  assert.ok(m.telas[0].l >= m.botoes[0].l - 2 && m.telas[0].t >= m.botoes[0].t - 2);
  await c.close();
});

test("a hora do dia troca a imagem", async () => {
  for (const [hora, fase] of [["10:30", "dia"], ["17:05", "fim"], ["22:30", "noite"]]) {
    const { p, c } = await pagina(A.b, A.url, { hora: HOJE + "T" + hora + ":00" });
    assert.equal(await p.locator("#m-sala").getAttribute("data-fase"), fase); await c.close();
  }
});

test("as definições antigas e o progresso continuam a abrir", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { daily: { minas: { date: HOJE, won: false, score: 0, time: 20 } }, rank: { "sudoku:dia": [{ score: 1, time: 1, extra: { day: "2026-12-05" } }] } } });
  const d = await guardado(p, "painel"); assert.equal(d[HOJE].minas, 1); assert.equal(d["2026-12-05"].sudoku, 2);
  assert.deepEqual(erros, []); await c.close();
});
