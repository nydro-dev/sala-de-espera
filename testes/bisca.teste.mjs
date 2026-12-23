/* Bisca: as regras, os adversários (não espreitam) e uma mão inteira no ecrã, a dois e a quatro. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";
import "../js/logic/base.js";
import "../js/logic/sueca.js";
import "../js/logic/bisca.js";
const { rng, bisca: R } = globalThis.SalaLogica;
let A; before(async () => { A = await arranca(); }); after(() => A.fim());

test("dar: três a cada um, o trunfo à vista é a última carta do monte", () => {
  for (const n of [2, 4]) for (let q = 0; q < n; q++) { const j = R.dar(q, rng("d" + n + q), n); assert.deepEqual(j.maos.map(m => m.length), Array(n).fill(3)); assert.equal(j.monte.length, 40 - 3 * n); assert.equal(j.monte.at(-1), j.carta); assert.equal(R.vez(j), (q + 1) % n); assert.ok(R.valida(j)); }
});

test("tirar do monte: primeiro quem levou a vaza, e a carta do trunfo sai no fim", () => {
  const j = R.dar(0, rng("m"), 2), [a, b] = j.monte; R.joga(j, j.maos[1][0]); const r = R.joga(j, j.maos[0][0]);
  assert.deepEqual(r.tiradas, [{ q: r.quem, c: a }, { q: 1 - r.quem, c: b }]); let u; while (j.monte.length) { const x = R.joga(j, R.simples(j, rng("s"))); if (x) u = x; } assert.equal(u.tiradas.at(-1).c, j.carta);
});

test("mãos até ao fim: 120 pontos, todas as vazas e contas certas", () => {
  for (const n of [2, 4]) for (let k = 0; k < 24; k++) { const r = rng("f" + n + k), j = R.dar(k % n, r, n); while (j.saidas.length < 40) { const c = k < 4 ? R.pensa(j, 12, r) : R.simples(j, r); assert.ok(j.maos[R.vez(j)].includes(c)); R.joga(j, c); assert.ok(R.valida(j)); } assert.equal(j.pontos[0] + j.pontos[1], 120); assert.equal(j.vazas[0] + j.vazas[1], 40 / n); }
  assert.deepEqual([[60, 5, 2], [61, 5, 2], [91, 8, 2], [120, 20, 2], [120, 10, 4], [100, 10, 2]].map(x => R.valor(...x)), [0, 1, 2, 4, 4, 2]);
});

test("os adversários não espreitam: com as cartas por ver trocadas, jogam a mesma", () => {
  for (let n = 0; n < 12; n++) {
    const r = rng("v" + n), j = R.dar(n % 2, r, 2); for (let k = 0; k < 6 + n; k++) R.joga(j, R.simples(j, r));
    const p = R.vez(j), t = JSON.parse(JSON.stringify(j)), o = t.maos[1 - p], x = o.splice(0, o.length); t.monte.unshift(...x); t.maos[1 - p] = t.monte.splice(x.length, x.length);
    assert.ok(R.valida(t)); assert.equal(R.pensa(j, 30, rng("p" + n)), R.pensa(t, 30, rng("p" + n)));
  }
});

for (const [n, largura] of [[2, 375], [4, 1280]]) test("uma mão no ecrã, a " + n + ": guarda a meio e conta no fim", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura, parado: true, guardado: { "seenHelp:bisca": true } }), estado = () => p.evaluate(() => JSON.parse(localStorage.getItem("sde:bisca")));
  const aVez = () => p.waitForFunction(() => /tua vez/.test(document.querySelector(".su-convite").textContent) && document.querySelector(".su-carta:not(:disabled)") || document.getElementById("modal").open, null, { timeout: 20000 });
  const joga = () => p.evaluate(() => { const l = document.querySelector(".su-carta:not(:disabled)"); if (l) l.click(); });
  await p.evaluate(() => { location.hash = "#/bisca"; }); await aVez();
  if (n === 4) { await p.getByRole("button", { name: "Jogadores" }).click(); await p.locator(".ms-op", { hasText: "A quatro" }).click(); await p.locator(".su-pessoa").nth(2).waitFor(); await aVez(); }
  assert.equal(await p.locator(".su-carta:not(:disabled)").count(), 3); assert.equal((await estado()).j.maos.length, n);
  await joga(); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" }); assert.ok(R.valida((await estado()).j), "sair a meio de uma vaza não estraga a mão");
  await p.reload(); await p.waitForFunction(() => window.Sala && Sala.sala); await p.evaluate(() => { location.hash = "#/bisca"; }); await aVez();
  for (let k = 0; k < 24 && !await p.evaluate(() => document.getElementById("modal").open); k++) { await joga(); await p.waitForTimeout(60); await aVez(); }
  const f = await estado(); assert.ok(f.fim); assert.equal(f.j.pontos[0] + f.j.pontos[1], 120); assert.equal(await p.locator(".su-monte").isVisible(), false);
  assert.match(await p.locator("#modal .big").textContent(), new RegExp(f.j.pontos[0] + "a " + f.j.pontos[1])); assert.deepEqual(erros, []); await c.close();
});
