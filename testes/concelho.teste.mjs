/* Concelhos e Passaporte: o mapa, o calendário, as pistas, um jogo inteiro no ecrã e o que fica guardado. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { arranca, pagina } from "./ajuda.mjs";
import "../js/logic/base.js";
import "../js/logic/concelho.js";
const L = globalThis.SalaLogica.concelho, DIA = "2026-12-24", hora = DIA + "T10:30:00", visto = { "seenHelp:concelho": true };
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const guardado = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("sde:" + k)), k);
const traz = p => p.evaluate(async () => { await Sala.traz(Sala.passaporte.DADOS); Sala.concelhos.prepara(); }); /* os contornos só chegam com o jogo */
const abre = async (p, h) => { await p.evaluate(h => { location.hash = h; }, h); await p.locator(".cc-painel").waitFor(); };
/* Escreve o nome no teclado do ecrã e toca no concelho certo (há nomes repetidos). */
const tenta = (p, i) => p.evaluate(i => {
  const t = c => document.querySelector('#cc-kb [data-k="' + c + '"]').click(), n = Sala.passaporte.nome(i);
  for (const c of Sala.passaporte.LISTA[i].nome.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()) t(c);
  [...document.querySelectorAll("#cc-sug button")].find(b => b.textContent === n).click();
}, i);

test("o calendário dá os 308 sem repetir, e as tentativas verificam-se", () => {
  const ds = k => new Date(Date.parse(L.INICIO) + k * 864e5).toISOString().slice(0, 10);
  for (const v of [0, 1]) assert.equal(new Set([...Array(308)].map((_, k) => L.dailyIndex(ds(v * 308 + k)))).size, 308);
  assert.equal(L.dayNumber(L.INICIO), 1); const c = L.dailyIndex(DIA), x = (c + 1) % 308;
  assert.deepEqual(L.repetir({ ds: DIA, guesses: [x, c] }), { ok: true, won: true, tries: 2 });
  for (const g of [[], [c, x], [x, x, c], [x], ["1"], [-1], null]) assert.ok(L.repetir({ ds: DIA, guesses: g }).erro, JSON.stringify(g));
  assert.ok(L.repetir({ ds: "2026-12-22", guesses: [x, c] }).erro, "antes do primeiro dia");
});

test("os dados: 308 concelhos, distritos certos, distâncias, rumos e vizinhos", async () => {
  const { p, c, erros } = await pagina(A.b, A.url); await traz(p);
  const r = await p.evaluate(() => {
    const P = Sala.passaporte, l = P.LISTA, de = (n, d) => l.findIndex(x => x.nome === n && (!d || x.d === d)), q = (a, b, d) => { const x = Sala.concelhos.pista(de(a), de(b, d)); return [x.km, x.r, !!x.viz]; };
    return { n: l.length, por: Object.fromEntries(Object.entries(P.DE).map(([d, x]) => [d, x.length])), nomes: new Set(l.map((_, i) => P.nome(i))).size, formas: l.every(x => /^M[\d-]/.test(x.forma) && /^M[\d-]/.test(x.mapa)),
      lp: q("Lisboa", "Porto"), pc: q("Porto", "Vila Nova de Gaia"), acores: q("Lisboa", "Lagoa", 42), feira: Sala.concelhos.procura("feira").map(P.nome), evora: Sala.concelhos.procura("Évora").map(P.nome), lagoa: Sala.concelhos.procura("lagoa").map(P.nome) };
  });
  assert.equal(r.n, 308); assert.equal(r.nomes, 308); assert.ok(r.formas); assert.equal(Object.keys(r.por).length, 29); assert.equal(r.por[18], 24); assert.equal(r.por[14], 21);
  assert.ok(Math.abs(r.lp[0] - 273) < 8, "Lisboa a Porto: " + r.lp[0]); assert.equal(r.lp[1], 0); assert.equal(r.pc[2], true); assert.equal(r.acores[1], 6); assert.ok(r.acores[0] > 1350 && r.acores[0] < 1500);
  assert.deepEqual(r.feira, ["Santa Maria da Feira"]); assert.deepEqual(r.evora, ["Évora"]); assert.deepEqual(r.lagoa.sort(), ["Lagoa (Faro)", "Lagoa (São Miguel)"]);
  assert.deepEqual(erros, []); await c.close();
});

test("o concelho do dia: pistas, acerto, carimbo, desafio do dia e uma só vez", async () => {
  const certo = L.dailyIndex(DIA), mau = (certo + 40) % 308;
  const { p, c, erros } = await pagina(A.b, A.url, { hora, guardado: visto, parado: true });
  await abre(p, "#/concelho/dia"); assert.equal(await p.locator("#g-title").textContent(), "Concelho do dia");
  /* No telemóvel, o contorno e o teclado cabem ao mesmo tempo. */
  assert.ok(await p.evaluate(() => document.querySelector("#cc-kb").getBoundingClientRect().bottom <= innerHeight), "teclado à vista");
  assert.ok(!(await p.locator(".cc-painel").innerHTML()).includes(await p.evaluate(i => Sala.passaporte.LISTA[i].nome, certo)), "o painel não diz o nome");
  await p.keyboard.type("zzx"); assert.equal(await p.locator("#cc-campo").textContent(), "Z", "letras que não levam a nenhum concelho não entram"); await p.keyboard.press("Backspace"); assert.match(await p.locator("#cc-campo").textContent(), /Escreve/);
  await tenta(p, mau); assert.match(await p.locator("#cc-l li").first().textContent(), /km.*%/); assert.equal(await p.locator("#cc-tent").textContent(), "2/6");
  await p.reload(); await p.locator(".cc-painel").waitFor(); assert.equal(await p.locator("#cc-tent").textContent(), "2/6", "o jogo a meio fica guardado");
  await tenta(p, certo); await p.locator("#modal[open]").waitFor(); assert.match(await p.locator("#modal").textContent(), /800.*Carimbo novo · 1 de 308/s);
  const d = (await guardado(p, "daily")).concelho; assert.deepEqual([d.date, d.won, d.score, d.extra.tries], [DIA, true, 800, 2]);
  assert.deepEqual((await guardado(p, "passaporte"))[certo], [DIA, 2, 1]); assert.equal((await guardado(p, "painel"))[DIA].concelho, 2);
  await p.reload(); await p.locator(".cc-painel.ganho").waitFor(); await p.waitForTimeout(300);
  assert.equal(await p.locator("#cc-escrever").isVisible(), false); assert.equal(await p.locator("#modal[open]").count(), 0); assert.equal((await guardado(p, "stats")).concelho.dia.played, 1, "conta uma vez");
  await p.evaluate(() => { location.hash = ""; }); assert.match(await p.locator(".dg").first().textContent(), /2\/6 · 800 pts/);
  assert.deepEqual(erros, []); await c.close();
});

test("seis falhas dizem qual era e não carimbam; o jogo livre carimba a azul", async () => {
  const certo = L.dailyIndex(DIA), { p, c, erros } = await pagina(A.b, A.url, { hora, guardado: visto, parado: true });
  await abre(p, "#/concelho"); for (let k = 1; k <= 6; k++) await tenta(p, (certo + k) % 308);
  await p.locator("#modal[open]").waitFor(); assert.match(await p.locator("#modal-title").textContent(), /^Era /); assert.equal((await guardado(p, "daily")).concelho.won, false); assert.equal(await guardado(p, "passaporte"), null);
  await p.locator("#modal").getByRole("button", { name: "Jogo livre" }).click(); await p.locator(".cc-painel:not(.perdido)").waitFor();
  const alvo = (await guardado(p, "concelho")).games.livre.alvo; assert.notEqual(alvo, certo); await tenta(p, alvo); await p.locator("#modal[open]").waitFor();
  assert.deepEqual((await guardado(p, "passaporte"))[alvo], [DIA, 1, 0]); assert.deepEqual(erros, []); await c.close();
});

test("o Passaporte: mapa, distritos, nomes só dos descobertos e dados estragados", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { hora, guardado: { passaporte: { 0: [DIA, 3, 1], 1: ["<img src=x>", 2, 0], 999: [DIA, 1, 0], x: 5 } } });
  await traz(p); await p.evaluate(() => Sala.passaporte.abrir()); await p.locator(".pp-mapa path").first().waitFor();
  assert.equal(await p.locator(".pp-mapa path").count(), 308); assert.equal(await p.locator(".pp-topo b").textContent(), "1"); assert.equal(await p.locator(".pp-mapa path.dia").count(), 1);
  await p.locator('.pp-regioes [data-d="1"]').click(); await p.waitForTimeout(600); assert.match(await p.locator(".pp-nota").textContent(), /Distrito de Aveiro: 1 de 19\. Águeda\./);
  const toca = i => p.evaluate(i => document.querySelector('.pp-mapa path[data-i="' + i + '"]').dispatchEvent(new MouseEvent("click", { bubbles: true })), i);
  await toca(1); assert.equal(await p.locator(".pp-nota").textContent(), "Este ainda está por descobrir."); await toca(0); assert.match(await p.locator(".pp-nota").textContent(), /Águeda, distrito de Aveiro.*24\/12\/2026, à 3/);
  assert.ok(await p.evaluate(() => { const m = document.querySelector("#modal .modal-card"); return m.scrollWidth <= m.clientWidth; }));
  assert.deepEqual(erros, []); await c.close();
});

test("azulejo: a partir do primeiro dia, fica completo com os cinco jogos; antes, com quatro", async () => {
  const q = { minas: 1, sudoku: 1, soli: 1, palavras: 2 }, { p, c } = await pagina(A.b, A.url, { hora, guardado: { painel: { "2026-12-22": q, "2026-12-23": q, "2026-12-24": { ...q, concelho: 1 } } } });
  assert.deepEqual(await p.evaluate(() => ["2026-12-22", "2026-12-23", "2026-12-24"].map(Sala.painel.completo)), [true, false, true]); await c.close();
});
