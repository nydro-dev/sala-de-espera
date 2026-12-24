/* O telemóvel deitado (e os muito estreitos): cada jogo cabe no ecrã sem andar a deslizar.   node --test testes/deitado.teste.mjs */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";

const CASINO = ["blackjack", "roleta"];
async function abre(p, jogo) {
  await p.evaluate(id => { localStorage.setItem("sde:seenHelp:" + id, "true"); location.hash = ""; }, jogo);
  await p.locator("#v-menu").waitFor({ state: "visible" });
  await p.evaluate(id => { location.hash = "#/" + id; }, jogo);
  /* O aviso do casino aparece sempre. Só se lhe davam 3 s e, se não chegasse a tempo, ficava-se à espera do jogo sem ter carregado em Entrar. */
  if (CASINO.includes(jogo)) await p.getByRole("button", { name: /18 anos ou mais · Entrar/ }).click();
  await p.waitForFunction(() => !document.getElementById("v-game").hidden); /* se não abrir, o erro diz como estava a página (ajuda.mjs) */
}

let A;
before(async () => { A = await arranca(); });
after(() => A.fim());

/* O tabuleiro e o que faz falta a cada jogada. */
const FAZ_FALTA = {
  sudoku: ["#g-board .sgrid", "#g-controls .pad", "#g-controls .tools"], minas: ["#g-board .mscroll", "#g-controls .minas-mode"], dobra: ["#g-board .t-board"],
  soli: ["#g-board .sl-board"], palavras: ["#g-board .w-grid", "#g-controls .w-kb"], concelho: ["#g-board .cc-quadro", "#g-controls .w-kb"], cobra: ["#g-board .cb-canvas"],
  blackjack: ["#g-board .table", "#g-controls .chips"], roleta: ["#g-board .rl-wheel", "#g-controls .chips"], nata: ["#g-board .nt-pastel"], sueca: ["#su-mesa"], bisca: ["#su-mesa"], domino: ["#su-mesa"],
};
const fora = p => p.evaluate(sels => sels.map(s => { const e = document.querySelector(s); if (!e) return s + " não existe"; const r = e.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? s + " " + [r.left, r.top, r.right, r.bottom].map(Math.round) : null; }).filter(Boolean), FAZ_FALTA[p.jogo]);

/* Com o relógio verdadeiro (semRelogio): aqui a data não interessa, e o simulado já deixou páginas paradas na máquina do GitHub (sueca.teste.mjs). */
for (const [largura, altura] of [[812, 375], [568, 320]]) test(`deitado, ${largura}×${altura}: o tabuleiro e os botões da jogada cabem no ecrã`, { timeout: 200000 }, async () => {
  const { c, p, erros } = await pagina(A.b, A.url, { largura, parado: true, semRelogio: true });
  await p.setViewportSize({ width: largura, height: altura });
  for (const jogo of Object.keys(FAZ_FALTA)) {
    p.jogo = jogo;
    await abre(p, jogo);
    await p.waitForSelector(FAZ_FALTA[jogo][0]);
    assert.deepEqual(await fora(p), [], jogo);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), jogo + ": a página não alarga");
  }
  assert.deepEqual(erros, []);
  await c.close();
});

test("rodar o telemóvel a meio do jogo refaz o tabuleiro", { timeout: 120000 }, async () => {
  const { c, p, erros } = await pagina(A.b, A.url, { largura: 390, parado: true, semRelogio: true });
  for (const jogo of ["dobra", "soli", "cobra", "minas"]) {
    p.jogo = jogo;
    await p.setViewportSize({ width: 390, height: 844 });
    await abre(p, jogo);
    await p.waitForSelector(FAZ_FALTA[jogo][0]);
    await p.setViewportSize({ width: 844, height: 390 });
    /* A máquina dos testes desenha devagar: espera-se que o tabuleiro se refaça, em vez de contar um tempo fixo. */
    let f; for (let i = 0; i < 40 && (f = await fora(p)).length; i++) await p.waitForTimeout(250);
    assert.deepEqual(f, [], jogo);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(s => { const r = document.querySelector(s).getBoundingClientRect(); return innerWidth === 390 && r.left >= -1 && r.right <= 391; }, FAZ_FALTA[jogo][0], { timeout: 10000 });
  }
  assert.deepEqual(erros, []);
  await c.close();
});
