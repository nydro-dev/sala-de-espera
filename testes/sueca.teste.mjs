/* Sueca: as regras (sem browser), os adversários (não espreitam) e uma mão inteira no ecrã. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";
import "../js/logic/base.js";
import "../js/logic/sueca.js";
const { rng, sueca: R } = globalThis.SalaLogica;
let A; before(async () => { A = await arranca(); }); after(() => A.fim());

test("baralho e distribuição: 40 cartas, 120 pontos, dez a cada um e o trunfo com quem dá", () => {
  const b = R.baralho(); assert.equal(new Set(b).size, 40); assert.equal(b.reduce((s, c) => s + R.pts(c), 0), 120);
  for (let q = 0; q < 4; q++) { const j = R.dar(q, rng("dar" + q)); assert.deepEqual(j.maos.map(m => m.length), [10, 10, 10, 10]); assert.ok(j.maos[q].includes(j.carta)); assert.equal(j.trunfo, j.carta[0]); assert.equal(R.vez(j), (q + 1) % 4); assert.ok(R.valida(j)); }
});

test("assistir, cortar e contar", () => {
  assert.deepEqual(R.legais(["E2", "EA", "C7"], ["E5"]), ["E2", "EA"]); assert.deepEqual(R.legais(["O2", "C7"], ["E5"]), ["O2", "C7"]); assert.deepEqual(R.legais(["O2", "C7"], []), ["O2", "C7"]);
  assert.equal(R.ganha(["EK", "E7", "EA", "E6"], "C"), 2, "o ás ganha à manilha");
  assert.equal(R.ganha(["EK", "E7", "EQ", "E6"], "C"), 1, "a manilha ganha ao rei"); assert.equal(R.ganha(["EQ", "EJ", "E6", "E5"], "C"), 1, "o valete ganha à dama");
  assert.equal(R.ganha(["EA", "C2", "O7", "C3"], "C"), 3, "o trunfo mais alto leva"); assert.equal(R.ganha(["E2", "OA", "PA", "O7"], "C"), 0, "baldar não ganha");
  assert.deepEqual([[60, 5], [61, 5], [90, 8], [91, 8], [120, 9], [120, 10]].map(x => R.valor(...x)), [0, 1, 1, 2, 2, 4]);
});

test("mãos jogadas até ao fim: 120 pontos, dez vazas, sempre a assistir", () => {
  for (let n = 0; n < 40; n++) {
    const r = rng("mao" + n), j = R.dar(n % 4, r); let k = 0;
    while (j.saidas.length < 40) { const p = R.vez(j), l = R.legais(j.maos[p], j.vaza), c = n < 6 ? R.pensa(j, 12, r) : R.simples(j, r); assert.ok(l.includes(c), "jogada ilegal"); R.joga(j, c); assert.ok(R.valida(j)); k++; }
    assert.equal(k, 40); assert.equal(j.pontos[0] + j.pontos[1], 120); assert.equal(j.vazas[0] + j.vazas[1], 10);
  }
});

test("os adversários não espreitam: com as outras mãos trocadas, jogam a mesma carta", () => {
  for (let n = 0; n < 12; n++) {
    const r = rng("ver" + n), j = R.dar(n % 4, r); for (let k = 0; k < 9 + n; k++) R.joga(j, R.simples(j, r));
    const p = R.vez(j), t = JSON.parse(JSON.stringify(j)), [a, b] = [0, 1, 2, 3].filter(q => q !== p && t.maos[q].length === t.maos[(p + 3) % 4].length || q === (p + 3) % 4).slice(0, 2);
    /* Troca entre dois adversários as cartas que quem joga não pode conhecer (a do trunfo viu-se). */
    if (b != null) { const fica = (m, q) => t.maos[q].filter(c => (c === t.carta) === m); const x = fica(false, a), y = fica(false, b), k = Math.min(x.length, y.length); t.maos[a] = [...fica(true, a), ...x.slice(k), ...y.slice(0, k)]; t.maos[b] = [...fica(true, b), ...y.slice(k), ...x.slice(0, k)]; }
    assert.equal(R.pensa(j, 30, rng("p" + n)), R.pensa(t, 30, rng("p" + n)));
  }
});

test("uma mão no ecrã: só deixa assistir, guarda a meio e conta no fim", async () => {
  /* Com o relógio verdadeiro: a data não interessa e joga-se com os tempos que a mesa tem na app. */
  const { p, c, erros } = await pagina(A.b, A.url, { parado: true, semRelogio: true, guardado: { "seenHelp:sueca": true } }), estado = () => p.evaluate(() => JSON.parse(localStorage.getItem("sde:sueca")));
  /* A minha vez, com uma carta em que carregar: a última joga-se sozinha, e contá-la como tentativa acabava o ciclo antes de a mão acabar. */
  const aVez = () => p.waitForFunction(() => /tua vez/.test(document.querySelector(".su-convite").textContent) && document.querySelector(".su-carta:not(:disabled)") || document.getElementById("modal").open, null, { timeout: 20000 });
  const joga = async () => { const d = await p.evaluate(() => { const l = [...document.querySelectorAll(".su-carta:not(:disabled)")]; if (l.length) l[0].click(); return l.length; }); return d; };
  await p.evaluate(() => { location.hash = "#/sueca"; }); await aVez();
  const s0 = await estado(), l = await p.evaluate(s => SalaLogica.sueca.legais(s.j.maos[0], s.j.vaza).length, s0);
  assert.equal(await p.locator(".su-carta:not(:disabled)").count(), l); assert.equal(await p.locator(".su-carta.nao").count(), 10 - l);
  await joga(); await p.waitForTimeout(50); await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" });
  const s1 = await estado(); assert.equal(s1.j.maos[0].length, 9); assert.match(await p.locator('.mn-tile[data-g="sueca"]').textContent(), /A meio · 0 a 0/);
  await p.reload(); await p.waitForFunction(() => window.Sala && Sala.sala); await p.evaluate(() => { location.hash = "#/sueca"; }); await aVez(); assert.ok((await estado()).j.saidas.length >= s1.j.saidas.length);
  for (let k = 0; k < 12 && !await p.evaluate(() => document.getElementById("modal").open); k++) { await joga(); await p.waitForTimeout(60); await aVez(); }
  const f = await estado(); assert.ok(f.fim); assert.equal(f.j.pontos[0] + f.j.pontos[1], 120);
  const v = R.valor(Math.max(...f.j.pontos), f.j.vazas[f.j.pontos[0] > f.j.pontos[1] ? 0 : 1]); assert.equal(f.placar[0] + f.placar[1], v);
  assert.match(await p.locator("#modal .big").textContent(), new RegExp(f.j.pontos[0] + "a " + f.j.pontos[1]));
  /* Quem faz todas as vazas ganha logo a partida: o botão muda de nome. */
  await p.getByRole("button", { name: Math.max(...f.placar) >= 4 ? "Nova partida" : "Dar outra vez" }).last().click(); await p.waitForFunction(q => JSON.parse(localStorage.getItem("sde:sueca")).quemDa === (q + 1) % 4, f.quemDa);
  assert.deepEqual(erros, []); await c.close();
});
