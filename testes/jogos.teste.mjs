/* O que esta versão mudou nos jogos: cartazes e filtro do menu, painel e pistas do Sudoku, a Cobra que passou a Elétrico. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const guardado = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("sde:" + k)), k);

test("cada jogo tem cartaz e o tempo escolhido põe à frente os que cabem", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { parado: true });
  assert.deepEqual(await p.evaluate(() => Sala.games.filter(g => g.ready && !(Sala.cartazes[g.id] && Sala.cartazes[g.id].tempo.length)).map(g => g.id)), []);
  /* O cartaz diz o nome do jogo: no menu não há outro sítio onde o ler. */
  assert.deepEqual(await p.evaluate(() => Sala.games.filter(g => g.ready).filter(g => { const s = document.createElement("div"); s.innerHTML = "<svg>" + Sala.cartazes[g.id].d() + "</svg>"; return !s.textContent.toLowerCase().includes(g.name.split(" ")[0].toLowerCase()); }).map(g => g.id)), []);
  /* Um nome de letra que a app não tem cai na letra do aparelho, e o número do cartaz sai do sítio. */
  const letras = await p.evaluate(() => { const ha = [...document.fonts].map(f => f.family.replace(/["']/g, "")); return Object.values(Sala.cartazes).flatMap(c => [...c.d().matchAll(/font-family="([^",]+)/g)].map(m => m[1])).filter(f => !ha.includes(f)); });
  assert.deepEqual(letras, []);
  for (const n of [1, 5, 15]) {
    await p.getByRole("button", { name: n + " min", exact: true }).click();
    const l = await p.evaluate(n => [...document.querySelectorAll(".mn-tile")].map(b => ({ cabe: Sala.cartazes[b.dataset.g].tempo.includes(n), fora: b.classList.contains("fora") })), n);
    assert.equal(l.length, 18); assert.ok(l.every(x => x.cabe !== x.fora)); assert.ok(l.findIndex(x => x.fora) >= l.filter(x => x.cabe).length, "os que cabem vêm primeiro");
  }
  await p.getByRole("button", { name: "15 min", exact: true }).click(); assert.equal(await p.locator(".mn-tile.fora").count(), 0);
  assert.deepEqual(erros, []); await c.close();
});

test("a primeira vez num jogo mostra só o objetivo; as regras ficam a um toque", async () => {
  const { p, c, erros } = await pagina(A.b, A.url);
  await p.locator('.mn-tile[data-g="dobra"]').click(); await p.getByRole("button", { name: "Jogar", exact: true }).waitFor();
  assert.equal(await p.locator("#modal-body h4").count(), 0); await p.getByRole("button", { name: "Ver as regras" }).click(); await p.getByText("Como jogar · Dobra").waitFor(); assert.ok(await p.locator("#modal-body h4").count() >= 3);
  await p.getByRole("button", { name: "Percebido" }).click(); await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="dobra"]').click(); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.getElementById("modal").open), false); assert.deepEqual(erros, []); await c.close();
});

test("Sudoku: o quadrado completo fica pintado e a pista explica, conta uma vez e bate certo com o servidor", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { "seenHelp:sudoku": true } });
  await p.evaluate(() => { location.hash = "#/sudoku"; }); await p.waitForFunction(() => { const d = JSON.parse(localStorage.getItem("sde:sudoku") || "null"); return d && d.solution[0]; });
  const poe = l => p.evaluate(l => { const d = JSON.parse(localStorage.getItem("sde:sudoku")); for (const i of l) { document.querySelectorAll(".sgrid .sc")[i].click(); document.querySelectorAll("#s-pad button")[d.solution[i] - 1].click(); } }, l);
  const raios = () => p.evaluate(() => [...Array(9)].map((_, b) => +document.querySelector("#sd-corte" + b + " circle").getAttribute("r")));
  const d = await guardado(p, "sudoku"), vazias = d.puzzle.map((v, i) => v ? -1 : i).filter(i => i >= 0), quadro = vazias.filter(i => i < 27 && i % 9 < 3);
  assert.deepEqual(await raios(), Array(9).fill(0)); await poe(quadro.slice(0, -1)); assert.equal((await raios())[0], 0); await poe(quadro.slice(-1));
  await p.waitForFunction(() => +document.querySelector("#sd-corte0 circle").getAttribute("r") >= 129); assert.deepEqual((await raios()).slice(1), Array(8).fill(0));
  await p.getByRole("button", { name: "Pista" }).click(); const t = await p.locator("#s-msg").textContent(); assert.match(t, /\(−200 pontos\)/); let s = await guardado(p, "sudoku");
  const { i, v } = s.pistaEm; assert.equal(s.hints, 1); assert.equal(s.vals[i], 0, "a pista não escreve o número"); assert.equal(v, s.solution[i]); assert.ok(t.includes(String(v)));
  await p.getByRole("button", { name: "Pista" }).click(); assert.equal((await guardado(p, "sudoku")).hints, 1, "a mesma pista não se paga duas vezes");
  await poe([i]); s = await guardado(p, "sudoku"); assert.deepEqual(s.log.at(-1), [i, v, 1]); assert.ok(!s.pistaEm);
  await poe(vazias.filter(k => !s.vals[k])); await p.getByText("Sudoku resolvido").waitFor(); assert.ok(await p.locator("#s-painel.pronto").count());
  assert.deepEqual(await p.evaluate(() => { const S = JSON.parse(localStorage.getItem("sde:sudoku")), L = SalaLogica, r = L.sudoku.repetir({ diff: S.diff, k: S.k, puzzle: S.puzzle.join(""), log: S.log, rnd: L.rng("sudoku:" + S.seed) }); return { ok: r.ok, errors: r.errors - S.errors, hints: r.hints - S.hints }; }), { ok: true, errors: 0, hints: 0 });
  assert.deepEqual(erros, []); await c.close();
});

test("Elétrico: recordes e jogo a meio da Cobra continuam, e cada passageiro vale o mesmo", async () => {
  const jogo = { snake: [[10, 5], [10, 4], [10, 3]], dir: [0, 1], apple: [10, 7], gold: null, grow: 0, score: 0, apples: 0, golds: 0, time: 12, state: "pause", speed: "normal", mode: "paredes", seed: "0001" };
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { cobra: jogo, "seenHelp:cobra": true, rank: { "cobra:normal": [{ name: "Ana", score: 480, time: 95, date: "2026-12-01T10:00:00Z" }] } } });
  const cartaz = p.locator('.mn-tile[data-g="cobra"]'); assert.match(await cartaz.textContent(), /Elétrico/); assert.match(await cartaz.getAttribute("aria-label"), /Recorde 480 pts/);
  await p.evaluate(() => { location.hash = "#/cobra"; }); await p.locator("#v-game").waitFor({ state: "visible" }); assert.equal(await p.locator("#g-title").textContent(), "Elétrico");
  await p.keyboard.press("ArrowRight"); await p.waitForFunction(() => document.getElementById("cb-score").textContent === "20"); await p.waitForFunction(() => document.getElementById("cb-len").textContent === "4");
  await p.keyboard.press("Space"); assert.equal((await guardado(p, "cobra")).state, "pause");
  assert.ok(await p.evaluate(() => { const v = document.querySelector(".cb-canvas"), d = v.getContext("2d").getImageData(0, 0, v.width, v.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4 * 997) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return s.size > 40; }), "a cidade está desenhada");
  assert.deepEqual(erros, []); await c.close();
});

test("as estatísticas mostram a Sueca, que não tem ranking", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { stats: { sueca: { partida: { played: 4, won: 3, streak: 2, best: 2, tSum: 900, tN: 3, tBest: 240, sSum: 0, sBest: 0, tAll: 1300 }, "*": { played: 4, won: 3 } } } } });
  await p.getByRole("button", { name: "Ranking e estatísticas" }).click(); const jogo = p.locator("#modal .rank-filters").getByRole("button", { name: "Sueca" });
  assert.equal(await jogo.count(), 0); await p.getByRole("button", { name: "Estatísticas", exact: true }).click(); await jogo.click(); assert.match(await p.locator("#modal .st-grid").textContent(), /3 · 75 %/);
  await p.locator("#modal .tabs").getByRole("button", { name: "Ranking" }).click(); assert.equal(await jogo.count(), 0); assert.equal(await p.locator("#modal .rank-filters button[aria-pressed=true]").first().textContent(), "Bólide");
  assert.deepEqual(erros, []); await c.close();
});

test("sair logo de um jogo não deixa nada a correr por trás dele", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: Object.fromEntries(["sudoku", "concelho", "palavras", "minas", "soli", "dobra", "cobra"].map(g => ["seenHelp:" + g, true])) });
  /* O que cada jogo deixou para o quadro seguinte só corre depois de se sair, como num aparelho lento. */
  await p.evaluate(async () => {
    const muda = h => new Promise(r => { addEventListener("hashchange", () => r(), { once: true }); location.hash = h; }), quadro = window.requestAnimationFrame, tira = window.cancelAnimationFrame;
    for (const g of Sala.games.filter(g => g.ready && !["bolide", "rali", "onda", "divida", "fuga"].includes(g.id))) for (const r of g.daily ? [g.id, g.id + "/dia"] : [g.id]) {
      const presos = new Map(); let n = 0; window.requestAnimationFrame = f => { presos.set(++n, f); return n; }; window.cancelAnimationFrame = k => { presos.delete(k); };
      await muda("#/" + r); const jogo = [...presos]; await muda(""); window.requestAnimationFrame = quadro; window.cancelAnimationFrame = tira;
      for (const [k, f] of jogo) if (presos.has(k)) try { f(performance.now()); } catch (e) { console.error(r + ": " + e.message); }
    }
  });
  assert.deepEqual(erros, []); await c.close();
});
