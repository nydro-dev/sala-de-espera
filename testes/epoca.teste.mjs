/* A época com amigos: as contas do servidor (numa base em memória) e a app, com um servidor a fingir.   node --test testes/epoca.teste.mjs */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { arranca, pagina } from "./ajuda.mjs";
import { tabela, podeVer, E } from "../server/lib/epoca.js";
import { tabelasAmigos, apagarContaSQL, limpar } from "../server/lib/comum.js";
import { onRequestPost as corrida } from "../functions/api/corrida.js";
import { mundo } from "./ajuda-corrida.mjs";

/* ---------- As contas ---------- */
const db = new DatabaseSync(":memory:"); for (const f of ["online", "moderacao"]) db.exec(fs.readFileSync("server/" + f + ".sql", "utf8"));
/* A D1 em miniatura: o que o servidor usa dela. */
const cmd = (sql, args = []) => ({ bind: (...a) => cmd(sql, a), all: async () => ({ results: db.prepare(sql).all(...args) }), first: async k => { const r = db.prepare(sql).get(...args); return r ? k ? r[k] : r : null; }, run: async () => ({ meta: { changes: db.prepare(sql).run(...args).changes } }), corre() { return /^\s*(SELECT|WITH)/.test(sql) ? this.all() : this.run(); } });
const env = { DB: { prepare: s => cmd(s), batch: async l => { const o = []; for (const s of l) o.push(await s.corre()); return o; } } };
await tabelasAmigos(env);
/* Datas à volta de hoje: a tabela do mês passado (fechada a partir do dia 2) e a deste. */
const HOJE = new Date().toISOString().slice(0, 10), ESTE = HOJE.slice(0, 7);
const gente = {}, novo = (nome, n) => { db.prepare("INSERT INTO contas VALUES (?, ?, ?, 'x', NULL, ?, ?)").run(n, nome.toLowerCase(), nome, HOJE, HOJE); return gente[nome] = { id: n }; };
["Ana", "Bento", "Carla", "Dinis"].forEach((n, i) => novo(n, i + 1));
const amigo = (a, b, quando) => [[a, b], [b, a]].forEach(([x, y]) => db.prepare("INSERT OR REPLACE INTO amigos (de, para, estado, quando) VALUES (?, ?, 'amigo', ?)").run(x, y, quando));
const dia = (c, jogo, ds, pontos, ganhou = 1) => db.prepare("INSERT INTO diarios VALUES (?, ?, ?, ?, 60, ?, ?)").run(c, jogo, ds, pontos, ganhou, ds + " 12:00:00");
const duelo = (de, para, venceu, acabou) => db.prepare("INSERT INTO duelos (de, para, jogo, modo, tab, quando, venceu, acabou) VALUES (?, ?, 'sudoku', 'easy', '0001', ?, ?, ?)").run(de, para, acabou, venceu, acabou);
const ver = async (c, mes = ESTE) => { const t = await tabela(env, { id: c }, mes); return { ...t, de: Object.fromEntries(t.gente.map(x => [x.alcunha, x])) }; };
const limpa = () => db.exec("DELETE FROM diarios; DELETE FROM duelos; DELETE FROM partidas; DELETE FROM tabuleiros; DELETE FROM amigos;");

test("os meses: somar, contar os dias, fechar no dia 2 e só ver os que o servidor ainda tem", () => {
  assert.deepEqual([E.soma("2026-12", 1), E.soma("2027-01", -1), E.soma("2027-01", -13), E.dias("2028-02"), E.dias("2026-12")], ["2027-01", "2026-12", "2025-12", 29, 31]);
  assert.deepEqual(["2026-12-31", "2027-01-01", "2027-01-02"].map(d => E.fechada("2026-12", d)), [false, false, true]);
  assert.deepEqual(["2026-11", "2026-12", "2027-01", "2027-02", "2027-1", "x' OR 1"].map(m => podeVer(m, "2026-12-31")), [false, true, true, false, false, false]);
  assert.equal(podeVer("2027-01", "2027-03-31"), true); assert.equal(podeVer("2027-05", "2027-07-31"), false, "o primeiro dia já foi apagado");
  assert.deepEqual(E.lugares([{ pontos: 3 }, { pontos: 9 }, { pontos: 9 }, { pontos: 1 }]).map(x => x.pos), [1, 1, 3, 4]);
});

test("cada jogo do dia vale conforme o resultado, e a Fuga conforme o tempo a bater dessa noite", async () => {
  limpa(); const ds = ESTE + "-03", L = globalThis.SalaLogica;
  const vale = async (jogo, pontos, ganhou = 1, d = ds) => { db.exec("DELETE FROM diarios"); dia(1, jogo, d, pontos, ganhou); return (await ver(1)).de.Ana.pontos; };
  for (const j of ["palavras", "concelho"]) { const v = []; for (const p of [1000, 800, 600, 400, 250, 150]) v.push(await vale(j, p)); assert.deepEqual(v, [10, 9, 8, 7, 6, 5], j); assert.equal(await vale(j, 0, 0), 2); }
  assert.deepEqual([await vale("sudoku", 1700), await vale("sudoku", 1699), await vale("sudoku", 200)], [10, 9, 5]);
  assert.deepEqual([await vale("minas", 2800), await vale("minas", 2000), await vale("minas", 500), await vale("minas", 0, 0)], [10, 8, 5, 2]);
  assert.deepEqual([await vale("soli", 300), await vale("soli", 200, 0)], [10, 2]);
  for (const d of [ds, ESTE + "-17"]) { const casa = L.fugaDia.doDia(d).casa, v = []; for (const q of [1, 1.2, 1.4, 1.9, 2.9, 4]) v.push(await vale("fuga", 600000 - Math.round(casa * q), 1, d)); assert.deepEqual(v, [10, 9, 8, 7, 6, 5], d); }
  assert.equal(await vale("palavras", 1000, 1, E.soma(ESTE, 1) + "-01"), 0, "o dia 1 do mês seguinte já é da outra época");
});

test("duelos, mesas e outros jogos têm um máximo por dia, e a soma e os lugares batem certo", async () => {
  limpa(); amigo(1, 2, "2020-01-01 00:00:00"); amigo(1, 3, "2020-01-01 00:00:00"); amigo(2, 4, "2020-01-01 00:00:00"); const d = ESTE + "-05 10:00:0";
  for (let i = 0; i < 5; i++) duelo(1, 2, 1, d + i); duelo(2, 1, 1, d + 6); duelo(2, 1, 0, ESTE + "-06 10:00:00");
  let t = await ver(1); assert.deepEqual([t.de.Ana.duelos, t.de.Bento.duelos], [[21, 3, 4], [13, 1, 4]], "contam as três melhores de cada dia, mais o empate do dia seguinte");
  for (let i = 0; i < 4; i++) db.prepare("INSERT INTO partidas VALUES (?, ?, 1, ?, ?)").run(3, i, d + i, i ? 1 : 0); assert.deepEqual((await ver(1)).de.Carla.mesa, [18, 3, 3]);
  for (const [j, tab, q] of [["sudoku", "a", "05"], ["sudoku", "b", "05"], ["minas", "a", "05"], ["sudoku", "c", "06"], ["fuga", "dia", "06"]]) db.prepare("INSERT INTO tabuleiros VALUES (3, ?, ?, ?)").run(j, tab, ESTE + "-" + q + " 09:00:00");
  dia(3, "palavras", ESTE + "-05", 1000); dia(4, "palavras", ESTE + "-05", 1000);
  t = await ver(1); assert.deepEqual(t.de.Carla.outros, [9, 3]); assert.deepEqual(t.gente.map(x => [x.alcunha, x.pos, x.pontos, x.eu]), [["Carla", 1, 37, false], ["Ana", 2, 21, true], ["Bento", 3, 13, false]], "o Dinis só é amigo do Bento");
  assert.equal((await ver(2)).de.Ana.pontos, 21, "os pontos são os mesmos em todas as tabelas"); assert.equal((await ver(3)).gente.length, 2);
});

test("as corridas com amigos contam à parte das mesas, também com as três melhores de cada dia", async () => {
  limpa(); amigo(1, 2, "2020-01-01 00:00:00"); const d = ESTE + "-05 10:00:0", partida = (...l) => db.prepare("INSERT INTO partidas VALUES (?, ?, ?, ?, ?)").run(...l);
  for (let i = 0; i < 5; i++) { partida(1, -77, i, d + i, i % 2); partida(1, 77, i, d + i, 1); } partida(2, -77, 1, d + 1, 0);
  const { Ana, Bento } = (await ver(1)).de; assert.deepEqual([Ana.corridas, Ana.mesa, Ana.pontos], [[14, 2, 3], [18, 3, 3], 32]); assert.deepEqual([Bento.corridas, Bento.mesa, Bento.pontos], [[2, 0, 1], null, 2]);
});

/* O pedido da app, a sala a sério (corridas/sala.js, com telemóveis a fingir) e a base. O caminho entre eles na Cloudflare está em corrida-amigos.teste.mjs. */
test("o resultado de uma corrida vem da sala, seja quem for a pedir, e escreve-se uma só vez", async () => {
  limpa(); amigo(1, 2, "2020-01-01 00:00:00"); const m = mundo(), p = (nome, arte, conta) => m.entra(nome, { arte, conta, certo: true }); p("Ana", .94, 1); p("Apagada", .91, 99); p("Bento", .88, 2); m.anda(1500); m.corrida(); m.sala.d.epoca[0].em = Date.parse(ESTE + "-05T23:59:58Z");
  let avaria = false; const salas = { idFromName: c => c, get: c => ({ fetch: async (url, o) => c === "7KQ2M9X" && url.endsWith("/contar") ? Response.json(m.sala.porContar(JSON.parse(o.body).ate)) : Response.json({ erro: "fechou" }, { status: 404 }) }) };
  const pede = async o => (await corrida({ request: new Request("https://sala.example/api/corrida", { method: "POST", body: JSON.stringify({ acao: "conta", codigo: "7KQ2M9X", ...o }) }), env: { CORRIDAS: salas, DB: { ...env.DB, prepare: s => { if (avaria) throw new Error("sem base"); return env.DB.prepare(s); } } } })).status, linhas = () => db.prepare("SELECT conta, mesa < 0 AS corrida, mao, quando, ganhou FROM partidas ORDER BY conta").all().map(r => Object.values(r));
  assert.deepEqual([await pede({ codigo: "ZZZZZZZ" }), await pede({ codigo: "<b>" }), await pede({ codigo: null }), linhas().length], [404, 404, 404, 0]);
  avaria = true; console.error = ((antes) => () => { console.error = antes; })(console.error); assert.equal(await pede(), 503); avaria = false; assert.equal(m.sala.porContar(0).length, 1, "o que não se escreveu continua à espera na sala");
  assert.equal(await pede({ r: 9, l: [[2, 1]], conta: 2, ganhou: 1 }), 204); const certo = [[1, 1, 1, ESTE + "-05 23:59:58", 1], [2, 1, 1, ESTE + "-05 23:59:58", 0]]; assert.deepEqual(linhas(), certo, "o que vem no pedido não interessa, e uma conta apagada não volta a existir"); assert.equal(m.sala.porContar(0).length, 0);
  assert.equal(await pede(), 204); m.sala.d.epoca.push({ r: 1, em: Date.now(), l: [[2, 1]] }); assert.equal(await pede(), 204); assert.deepEqual(linhas(), certo, "a mesma corrida não se escreve duas vezes"); const { Ana, Bento } = (await ver(1)).de; assert.deepEqual([Ana.corridas, Bento.corridas], [[6, 1, 1], [2, 0, 1]]);
});

test("numa época fechada só entra quem já era amigo; uma alcunha oculta não sai; apagar a conta leva tudo", async () => {
  limpa(); const antes = E.soma(ESTE, -2); amigo(1, 2, antes + "-10 10:00:00"); amigo(1, 3, ESTE + "-01 00:00:01");
  for (const c of [1, 2, 3]) dia(c, "palavras", antes + "-20", c * 200); db.exec("INSERT INTO moderacao (nome, estado, quando) VALUES ('bento', 'oculta', '2026-01-01')");
  const t = await ver(1, antes); assert.equal(t.fechada, true); assert.deepEqual(t.gente.map(x => x.alcunha), ["Alcunha oculta", "Ana"]); assert.equal((await ver(1)).gente.length, 3); db.exec("DELETE FROM moderacao");
  db.exec("INSERT INTO partidas VALUES (1, 1, 1, '" + ESTE + "-01 00:00:00', 1), (2, 1, 1, '" + ESTE + "-01 00:00:00', 0), (2, 2, 1, '2020-01-01 00:00:00', 0)");
  await env.DB.batch(apagarContaSQL(env, 1)); assert.deepEqual(db.prepare("SELECT conta, mesa FROM partidas ORDER BY mesa").all().map(r => [r.conta, r.mesa]), [[2, 1], [2, 2]]);
  await limpar(env); assert.equal(db.prepare("SELECT COUNT(*) AS n FROM partidas").get().n, 1, "as partidas com mais de 90 dias saem");
});

/* ---------- A app ---------- */
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const p = (id, alcunha, pontos, pos, mais = {}) => ({ id, alcunha, eu: id === 1, pontos, pos, dia: pontos ? { palavras: [pontos - 10, 9, 12] } : {}, duelos: pontos ? [10, 1, 3] : null, mesa: null, outros: null, ...mais });
const mes = (m, fechada, gente, anterior = false) => ({ mes: m, fechada, anterior, gente });
const DEZ = [p(2, "WWWWWWWWWWWWWWWW", 214, 1), p(1, "Ana", 180, 2, { dia: { palavras: [144, 9, 12] }, mesa: [6, 1, 1], corridas: [14, 2, 3], outros: [6, 2] }), p(3, "Carla", 95, 3), p(4, "Dinis", 0, 4)];
/* O servidor a fingir: "tabelas" por mês. */
const servidor = tabelas => async r => {
  const u = new URL(r.request().url()), j = (s, d) => r.fulfill({ status: s, contentType: "application/json", body: JSON.stringify(d) });
  if (u.pathname === "/api/amigos") return j(200, { eu: { id: 1, alcunha: "Ana", hoje: {} }, dia: "2026-12-22", amigos: [2, 3, 4].map(id => ({ id, alcunha: "Amigo " + id, v: 0, d: 0, e: 0, hoje: {} })), pedidos: [], enviados: [], duelos: [], mesas: [] });
  if (u.pathname === "/api/epoca") { servidor.pedidos.push(u.searchParams.get("mes")); const t = tabelas[u.searchParams.get("mes")]; return t ? j(200, t) : j(400, { erro: "Não há tabela para esse mês." }); }
  return j(200, {});
};
servidor.pedidos = [];
const conta = { online: { alcunha: "Ana", sessao: "x".repeat(43) }, "duelPass:off": true };
const abre = (tabelas, o = {}) => { servidor.pedidos = []; return pagina(A.b, A.url, { parado: true, api: servidor(tabelas), ...o, guardado: { ...conta, ...o.guardado } }); };
const cabe = q => q.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("#modal-body")].map(b => b.scrollWidth - b.clientWidth)));
const foto = async (q, n) => { if (process.env.FOTOS) await q.screenshot({ path: process.env.FOTOS + "/" + n + ".png" }); };

test("sem conta ou sem amigos, o quadro não aparece", async () => {
  const { p: q, c, erros } = await pagina(A.b, A.url); assert.equal(await q.locator("#m-epoca").isVisible(), false); assert.deepEqual(erros, []); await c.close();
});

for (const [largura, tema] of [[320, "light"], [375, "dark"], [1280, "light"]]) test(`o quadro no menu e a janela, a ${largura} px`, async () => {
  const { p: q, c, erros } = await abre({ "2026-12": mes("2026-12", false, DEZ) }, { largura, tema });
  await q.locator("#m-epoca").waitFor(); assert.match(await q.locator("#m-epoca").getAttribute("aria-label"), /^Época de dezembro\. Faltam 9 dias\. Estás em 2\.º lugar de 4, com 180 pontos/);
  assert.ok(await cabe(q) <= 0, "o menu alarga"); await q.locator("#m-epoca").scrollIntoViewIfNeeded(); await foto(q, "ep-menu-" + largura);
  await q.locator("#m-epoca").click(); await q.locator(".ep-podio").waitFor(); assert.match(await q.locator(".ep-lousa>p").textContent(), /Estás a 34 pontos de W+\./); assert.ok(await cabe(q) <= 0, "a janela alarga"); await foto(q, "ep-janela-" + largura);
  await q.locator(".ep-l li.eu button").click(); assert.match(await q.locator(".ep-l li.eu .ep-contas").textContent(), /^Palavras9 ganhos em 12144Duelos1 ganho em 310Cartas e Dominó1 ganha em 16Corridas de Bólide2 ganhas em 314Outros jogos2 vezes6$/); assert.ok(await cabe(q) <= 0); await foto(q, "ep-contas-" + largura);
  assert.deepEqual(await q.locator(".ep-leg span").allTextContents(), ["Desafio e Fuga do dia", "Duelos", "Cartas e Dominó com amigos", "Corridas com amigos", "Outros jogos"]); assert.equal(new Set(await q.locator(".ep-leg i").evaluateAll(l => l.map(n => getComputedStyle(n).backgroundColor))).size, 5, "cada origem tem a sua cor"); assert.equal(await q.locator(".ep-l li.eu .ep-n u").count(), 5);
  await q.evaluate(() => { Sala.share = d => { window.partilhado = d; }; }); await q.getByRole("button", { name: "Partilhar" }).click(); assert.deepEqual((await q.evaluate(() => window.partilhado.lines)).slice(0, 4), ["180 pontos", "Desafio e Fuga do dia: 144 pontos", "Corridas com amigos: 14 pontos", "Duelos: 10 pontos"], "na imagem cabem três origens: as que deram mais");
  await q.locator(".ep-regras summary").click(); assert.match(await q.locator(".ep-regras").textContent(), /Corridas de Bólide com amigos: 6 por ficares à frente das outras pessoas e 2 por acabares atrás\./); assert.ok(await cabe(q) <= 0); await q.locator(".ep-regras").scrollIntoViewIfNeeded(); await foto(q, "ep-regras-" + largura);
  await q.getByRole("button", { name: "Jogar a Fuga do dia" }).click(); await q.waitForFunction(() => location.hash === "#/fuga/dia"); assert.deepEqual(erros.filter(e => !/WebGL/i.test(e)), []); await c.close();
});

test("ao fechar o mês, quem ganhou sabe-o uma vez e a peça chega à vitrina", async () => {
  const fim = mes("2026-12", true, [p(1, "Ana", 250, 1), p(2, "Bento", 214, 2)]), jan = mes("2027-01", false, [p(1, "Ana", 0, 1), p(2, "Bento", 0, 1)], true), o = { hora: "2027-01-02T10:30:00", antes: q => q.addInitScript(() => { window.vibrou = 0; Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false } }); /* o evaluate do Playwright conta como um toque */ navigator.vibrate = () => { window.vibrou++; return true; }; }) };
  const { p: q, c, erros } = await abre({ "2026-12": fim, "2027-01": jan }, o); await q.locator("#modal[open]").getByText("Ganhaste a época").waitFor(); assert.equal(await q.evaluate(() => window.vibrou), 0, "o aviso abre sozinho: sem um toque antes, o browser recusa a vibração e queixa-se"); await foto(q, "ep-ganhou");
  assert.deepEqual(await q.evaluate(() => { const T = Sala.trofeus.guardado(); return [Sala.trofeus.nivel(T, "epoca"), T.ep]; }), [2, { "2026-12": 1 }]); assert.ok(!servidor.pedidos.includes("2026-11"), "antes da primeira época não há nada");
  await q.getByRole("button", { name: "Ver a tabela", exact: true }).click(); await q.getByText("Ganhaste tu.").waitFor(); assert.equal(await q.locator(".ep-hoje").count(), 0);
  await q.getByRole("button", { name: "Mês seguinte" }).click(); await q.getByText("Ainda ninguém tem pontos.").first().waitFor(); await q.evaluate(() => Sala.modal.close()); assert.match(await q.locator("#m-epoca").textContent(), /O quadro está limpo/);
  await q.reload(); await q.locator("#m-epoca").waitFor(); await q.waitForTimeout(500); assert.equal(await q.locator("#modal[open]").count(), 0, "só se anuncia uma vez");
  /* Os pontos do servidor desaparecem com o tempo; a peça fica. */
  await q.evaluate(() => { localStorage.removeItem("sde:epoca"); }); assert.equal(await q.evaluate(() => { Sala.trofeus.recolhe(); return Sala.trofeus.nivel(Sala.trofeus.guardado(), "epoca"); }), 2); assert.deepEqual(erros, []); await c.close();
});

test("a 1 de janeiro ainda não se anuncia nada; sem companhia ou em último não há peça", async () => {
  let x = await abre({ "2026-12": mes("2026-12", false, DEZ), "2027-01": mes("2027-01", false, DEZ, true) }, { hora: "2027-01-01T10:30:00" }); await x.p.locator("#m-epoca").waitFor(); assert.deepEqual([...new Set(servidor.pedidos)], ["2027-01"]); await x.p.locator("#m-epoca").click(); await x.p.getByRole("button", { name: "Mês anterior" }).click(); await x.p.getByText("A fechar: a tabela fica certa no dia 2.").waitFor(); assert.deepEqual(x.erros, []); await x.c.close();
  for (const [g, peca, frase] of [[[p(2, "Bento", 90, 1), p(1, "Ana", 80, 2)], 0, /Ganhou Bento, e ficaste em 2\.º lugar/], [[p(2, "Bento", 90, 1), p(1, "Ana", 80, 2), p(3, "Carla", 0, 3)], 1, /Ganhou Bento/]]) {
    x = await abre({ "2026-12": mes("2026-12", true, g), "2027-01": mes("2027-01", false, DEZ, true) }, { hora: "2027-01-05T10:30:00" }); await x.p.waitForFunction(() => /Ganhou/.test(document.getElementById("toast").textContent)); assert.match(await x.p.locator("#toast").textContent(), frase);
    assert.equal(await x.p.evaluate(() => Sala.trofeus.nivel(Sala.trofeus.guardado(), "epoca")), peca); await x.c.close();
  }
});

test("sem rede mostra a última tabela, e dados estragados não param o menu", async () => {
  const { p: q, c } = await abre({ "2026-12": mes("2026-12", false, DEZ) }); await q.locator("#m-epoca").waitFor(); await q.route("**/api/**", r => r.abort()); await q.locator("#m-epoca").click(); await q.getByText("Sem ligação: isto é o que se sabia").waitFor(); assert.equal(await q.locator(".ep-l>li").count(), 4);
  await q.evaluate(() => { Sala.modal.close(); for (const v of [{ de: "Ana", atual: { mes: "2026-12", gente: [{ id: "<b>" }] }, fim: { a: 1, "2026-11": null }, visto: "x" }, 5, "x"]) { Sala.store.set("epoca", v); Sala.epoca.menu(); Sala.trofeus.recolhe(); } }); assert.equal(await q.locator("#m-epoca").isVisible(), false); await c.close();
});
