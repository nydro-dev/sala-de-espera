/* Dominó: as regras e as contas, os adversários (não espreitam), a linha que cabe na mesa e uma mão inteira no ecrã, a quatro e a dois. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";
import "../js/logic/base.js";
import "../js/logic/sueca.js";
import "../js/logic/domino.js";
const { rng, domino: R } = globalThis.SalaLogica;
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const vazio = (maos, o) => ({ maos, monte: [], linha: [], meio: 0, saida: "", quemDa: 0, abre: 0, saidas: [], falta: maos.map(() => ""), pontos: [0, 0], vazas: [0, 0], fim: null, ...o });

test("dar: sete a cada um, e a primeira saída é do duplo mais alto", () => {
  for (const n of [4, 2]) for (let k = 0; k < 30; k++) {
    const j = R.dar(-1, rng("d" + n + k), n); assert.deepEqual(j.maos.map(m => m.length), Array(n).fill(7)); assert.equal(j.monte.length, 28 - 7 * n); assert.ok(R.valida(j));
    assert.ok(j.maos[R.vez(j)].includes(j.saida)); assert.deepEqual(R.jogadas(j), [j.saida + "D"]); if (n === 4) assert.equal(j.saida, "66");
    const d = R.dar(1, rng("e" + n + k), n); assert.equal(R.vez(d), 1); assert.equal(R.jogadas(d).length, 7);
  }
});

test("encostar, escolher o lado, passar e ir ao monte", () => {
  const j = vazio([["36", "06"], ["11", "22"], ["35", "00"], ["12", "44"]], { linha: ["66"] });
  assert.deepEqual(R.jogadas(j), ["36E", "36D", "06E", "06D"]); R.joga(j, "36E"); assert.deepEqual(j.linha, ["36", "66"]); assert.equal(j.meio, 1); assert.deepEqual(R.pontas(j), ["3", "6"]);
  assert.equal(R.forcada(j), "-"); R.joga(j, "-"); assert.equal(j.falta[1], "36"); assert.deepEqual(R.jogadas(j), ["35E"]); R.joga(j, "35E"); assert.deepEqual(j.linha, ["53", "36", "66"]);
  const m = vazio([["11"], ["22", "33"]], { linha: ["66"], monte: ["12", "56"] }); assert.deepEqual(R.jogadas(m), ["+"]); assert.deepEqual(R.joga(m, "+").tiradas, [{ q: 0, c: "12" }]); assert.equal(R.vez(m), 0); R.joga(m, "+"); assert.deepEqual(R.jogadas(m), ["56E", "56D"]);
});

test("contas: bater, fechar e empatar", () => {
  const b = vazio([["16"], ["55", "01"], ["66"], ["12"]], { linha: ["11"] }), r = R.joga(b, "16D"); assert.deepEqual([r.fim.bateu, r.fim.ganha, r.fim.sai], [true, 0, 0]); assert.deepEqual(r.fim.somas, [0, 11, 12, 3]); assert.deepEqual(b.pontos, [14, 0]); assert.deepEqual(R.jogadas(b), []);
  /* As sete pedras do um na mesa, com um nas duas pontas: ninguém abre. */
  const linha = ["10", "02", "21", "11", "13", "34", "41", "15", "56"], fecha = maos => { const j = vazio(maos, { linha: linha.slice(), abre: 1, quemDa: 3 }); return [j, R.joga(j, "16D")]; };
  const [f, x] = fecha([["22"], ["16", "33"], ["00"], ["44"]]); assert.deepEqual(f.linha.at(-1), "61"); assert.deepEqual([x.fim.bateu, x.fim.ganha, x.fim.sai], [false, 0, 2]); assert.deepEqual(f.pontos, [14, 0]);
  const [e, y] = fecha([["33"], ["16", "22"], ["23"], ["25"]]); assert.deepEqual([y.fim.ganha, y.fim.sai], [-1, 3]); assert.deepEqual(e.pontos, [0, 0]);
});

test("mãos até ao fim: as 28 pedras, a linha certa e as pintas do adversário", () => {
  for (const n of [4, 2]) for (let k = 0; k < 40; k++) {
    const r = rng("f" + n + k), j = R.dar(k % 3 ? k % n : -1, r, n); while (!j.fim) { const c = k < 5 ? R.pensa(j, 10, r) : R.simples(j, r); assert.ok(R.jogadas(j).includes(c)); R.joga(j, c); assert.ok(R.valida(j)); assert.ok(j.saidas.length < 90); }
    const { ganha: g, somas } = j.fim; assert.deepEqual(somas, j.maos.map(R.soma)); if (g >= 0) { assert.equal(j.pontos[g], somas.filter((_, q) => q % 2 !== g).reduce((a, b) => a + b, 0)); assert.equal(j.pontos[1 - g], 0); assert.equal(R.seguinte(j) % 2, g); } else assert.deepEqual(j.pontos, [0, 0]);
  }
});

test("os adversários não espreitam: com as pedras por ver trocadas, jogam a mesma", () => {
  for (const n of [4, 2]) for (let k = 0; k < 12; k++) {
    const r = rng("v" + n + k), j = R.dar(-1, r, n); for (let q = 0; q < 3 + k && !j.fim; q++) R.joga(j, R.simples(j, r)); if (j.fim) continue;
    const p = R.vez(j), t = JSON.parse(JSON.stringify(j)), saco = [...t.monte, ...t.maos.flatMap((m, q) => q === p ? [] : m)].reverse(); t.monte = saco.splice(0, t.monte.length); t.maos = t.maos.map((m, q) => q === p ? m : saco.splice(0, m.length));
    assert.ok(R.valida(t)); assert.equal(R.pensa(j, 20, rng("p" + k)), R.pensa(t, 20, rng("p" + k)));
  }
});

for (const [n, largura] of [[4, 375], [2, 1280]]) test("uma mão no ecrã, a " + n + ": escolher o lado, guardar a meio e contar no fim", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { largura, parado: true, guardado: { "seenHelp:domino": true } }), estado = () => p.evaluate(() => JSON.parse(localStorage.getItem("sde:domino")));
  const aVez = () => p.waitForFunction(() => document.querySelector(".do-pedra:not(:disabled)") || document.getElementById("modal").open, null, { timeout: 30000 });
  const joga = () => p.evaluate(() => { const l = document.querySelector(".do-pedra:not(:disabled)"); if (l) l.click(); const a = document.querySelectorAll(".do-alvo"); if (a.length) a[1].click(); return a.length; });
  /* Nenhuma pedra da linha em cima de outra, nem fora da mesa. */
  const arrumada = () => p.evaluate(() => { const l = JSON.parse(localStorage.getItem("sde:domino")).j.linha; if (!l.length) return true; for (let lim = 4; lim <= 14; lim += .5) for (let meio = 0; meio < l.length; meio++) { const q = Sala.mesaDomino.dobra(l, meio, lim), h = x => x.r % 180 ? [1, .5] : [.5, 1]; for (let a = 0; a < q.length; a++) for (let b = 0; b < a; b++) { const [x, y] = h(q[a]), [z, w] = h(q[b]); if (Math.abs(q[a].x - q[b].x) < x + z - .01 && Math.abs(q[a].y - q[b].y) < y + w - .01) return JSON.stringify([l, meio, lim, a, b]); } } return true; });
  await p.evaluate(() => { location.hash = "#/domino"; }); await aVez();
  if (n === 2) { await p.getByRole("button", { name: "Jogadores" }).click(); await p.locator(".ms-op", { hasText: "A dois" }).click(); await p.waitForFunction(() => document.querySelectorAll(".su-pessoa").length === 1); await aVez(); }
  assert.equal((await estado()).j.maos.length, n); await joga(); await p.waitForTimeout(300);
  await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" }); assert.ok(R.valida((await estado()).j), "sair a meio não estraga a mão");
  await p.reload(); await p.waitForFunction(() => window.Sala && Sala.sala); await p.evaluate(() => { location.hash = "#/domino"; });
  for (let k = 0; k < 60; k++) { await aVez(); if (await p.evaluate(() => document.getElementById("modal").open)) break; await joga(); await p.waitForTimeout(60); }
  const f = await estado(); assert.ok(f.fim && f.j.fim); assert.equal(await arrumada(), true); assert.deepEqual(f.placar, f.j.pontos); assert.equal(await p.locator(".do-abertas").count(), n - 1);
  assert.equal(await p.locator("#modal .big").textContent().then(t => parseInt(t.replace("+", ""))), Math.max(...f.j.pontos)); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.locator("#modal").getByRole("button", { name: /^(Dar outra vez|Nova partida)$/ }).click(); await p.waitForFunction(() => JSON.parse(localStorage.getItem("sde:domino")).fim === false); assert.equal((await estado()).quemDa, Math.max(...f.placar) >= R.ATE ? -1 : f.j.fim.sai); assert.deepEqual(erros, []); await c.close();
});
