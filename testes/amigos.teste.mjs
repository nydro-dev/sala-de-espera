/* Amigos e duelos na lista: o servidor a sério (base local do wrangler) e a app em dois browsers separados. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import "../js/logic/base.js";
import "../js/logic/fantasma.js";
import "../js/data/rali.js";
import "../js/logic/rali.js";
import { semPintar } from "./ajuda-bolide.mjs";
import { arranca, pagina } from "./ajuda.mjs";
const PORTA = 8797, URL0 = "http://127.0.0.1:" + PORTA + "/", dir = fs.mkdtempSync(path.join(os.tmpdir(), "sala-amigos-")), estado = path.join(dir, "estado"), site = path.join(dir, "site");
const W = path.resolve("node_modules/wrangler/bin/wrangler.js"), env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
let proc, A;
before(async () => {
  fs.mkdirSync(site); for (const f of ["_headers", "index.html", "privacidade.html", "sw.js", "manifest.webmanifest", "css", "js", "img", "fonts", "icone-senha-192.png"]) fs.cpSync(f, path.join(site, f), { recursive: true });
  /* Numa cópia à parte: dois wrangler na mesma pasta (o outro é o de api.teste.mjs) estragam os temporários um do outro. */
  for (const f of ["wrangler.toml", "functions", "server", "js"]) fs.cpSync(f, path.join(dir, f), { recursive: true });
  /* As tabelas dos amigos não se criam aqui de propósito: o servidor tem de as criar sozinho. */
  for (const f of ["server/visitas.sql", "server/online.sql", "server/moderacao.sql"]) execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--file", f, "--yes"], { env, cwd: dir, stdio: "pipe" });
  proc = spawn(process.execPath, [W, "pages", "dev", site, "--port", String(PORTA), "--ip", "127.0.0.1", "--inspector-port", String(PORTA + 1000), "--persist-to", estado], { env, cwd: dir, stdio: "pipe" }); let log = ""; proc.stdout.on("data", d => log += d); proc.stderr.on("data", d => log += d);
  for (let i = 0; ; i++) { try { if ((await fetch(URL0 + "api/ranking?jogo=sudoku&modo=easy")).ok) break; } catch (e) {} if (i > 90) throw new Error("O servidor não arrancou:\n" + log.slice(-1500)); await new Promise(r => setTimeout(r, 1000)); }
  A = await arranca();
}, { timeout: 180000 });
after(async () => { await A?.fim(); if (proc?.pid) { if (process.platform === "win32") try { execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" }); } catch (e) {} else proc.kill("SIGTERM"); } await new Promise(r => setTimeout(r, 1500)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (e) {} });

const pede = async (m, c, corpo, sessao) => { const r = await fetch(URL0 + "api/" + c, { method: m, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao ? { Authorization: "Bearer " + sessao } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined }), t = await r.text(); return { s: r.status, d: t && r.headers.get("content-type")?.includes("json") ? JSON.parse(t) : null }; };
const conta = async alcunha => { const senha = crypto.randomUUID(), { s, d } = await pede("POST", "conta", { alcunha, senha, idade: true }); assert.equal(s, 201, JSON.stringify(d)); return { alcunha, senha, sessao: d.sessao, am: (corpo, ok = 200) => pede("POST", "amigos", corpo, d.sessao).then(r => (assert.equal(r.s, ok, JSON.stringify(r.d)), r.d)), du: (corpo, ok = 200) => pede("POST", "duelos", corpo, d.sessao).then(r => (assert.equal(r.s, ok, JSON.stringify(r.d)), r.d)), ve: () => pede("GET", "amigos", null, d.sessao).then(r => r.d) }; };
const junta = async (a, b) => { await a.am({ acao: "convite", codigo: (await pede("POST", "convite", {}, b.sessao)).d.codigo }); return [(await b.ve()).eu.id, (await a.ve()).eu.id]; };
const res = (s, t = 60, p = 0) => ({ s, t, p, w: s > 0 });

test("pedidos: aceitar, recusar em silêncio, cancelar e remover", async () => {
  const a = await conta("Ana P"), b = await conta("Bento P");
  assert.equal((await pede("GET", "amigos")).s, 401);
  await a.am({ acao: "pedir", alcunha: "Ninguém" }, 404); await a.am({ acao: "pedir", alcunha: "ana p" }, 400);
  assert.equal((await a.am({ acao: "pedir", alcunha: "bento.p" })).pediu, "Bento P");
  let vb = await b.ve(); assert.deepEqual(vb.pedidos.map(p => p.alcunha), ["Ana P"]); const ida = vb.pedidos[0].id, idb = vb.eu.id;
  await a.am({ acao: "aceitar", id: idb }, 404);
  await b.am({ acao: "recusar", id: ida });
  let va = await a.am({ acao: "pedir", alcunha: "Bento P" }); assert.deepEqual(va.enviados.map(p => p.alcunha), ["Bento P"], "a recusa não se nota");
  assert.equal((await b.ve()).pedidos.length, 0, "e pedir outra vez não incomoda");
  assert.equal((await a.am({ acao: "cancelar", id: idb })).enviados.length, 0);
  /* Quem recusou muda de ideias. */
  await b.am({ acao: "pedir", alcunha: "Ana P" }); va = await a.am({ acao: "aceitar", id: idb }); assert.deepEqual(va.amigos.map(x => x.alcunha), ["Bento P"]);
  vb = await b.ve(); assert.deepEqual(vb.amigos.map(x => x.alcunha), ["Ana P"]); assert.equal(vb.enviados.length + vb.pedidos.length, 0);
  await b.am({ acao: "remover", id: ida }); va = await a.ve(); assert.equal(va.amigos.length + va.enviados.length + va.pedidos.length, 0);
  await a.am({ acao: "pedir", alcunha: "Bento P" }); assert.equal((await b.ve()).pedidos.length, 0, "quem foi removido não volta a pedir");
  await a.du({ acao: "criar", para: [idb], jogo: "sudoku", modo: "easy", tab: "0001" }, 403);
  /* Dois pedidos cruzados juntam logo. */
  const c = await conta("Carla P"); await c.am({ acao: "pedir", alcunha: "Ana P" }); assert.equal((await a.am({ acao: "pedir", alcunha: "Carla P" })).juntou, "Carla P");
});

test("convites: servem a várias pessoas e deixam de valer quando se faz outro", async () => {
  const a = await conta("Ana C"), b = await conta("Bento C"), c = await conta("Carla C");
  const cod = (await pede("POST", "convite", {}, a.sessao)).d.codigo; assert.match(cod, /^AMI-[0-9A-Z]{5}-[0-9A-Z]{5}$/);
  assert.equal((await pede("POST", "convite", {}, a.sessao)).d.codigo, cod);
  assert.equal((await pede("GET", "convite?codigo=" + cod.toLowerCase())).d.alcunha, "Ana C"); assert.equal((await pede("GET", "convite?codigo=AMI-00000-00000")).s, 404);
  await a.am({ acao: "convite", codigo: cod }, 400); await b.am({ acao: "convite", codigo: cod }); assert.equal((await b.am({ acao: "convite", codigo: cod })).ja, true);
  const novo = (await pede("POST", "convite", { novo: true }, a.sessao)).d.codigo; assert.notEqual(novo, cod);
  await c.am({ acao: "convite", codigo: cod }, 404); await c.am({ acao: "convite", codigo: novo });
  assert.equal((await a.ve()).amigos.length, 2);
});

test("duelos: os dois resultados, o placar certo e nada contado duas vezes", async () => {
  const a = await conta("Ana D"), b = await conta("Bento D"), c = await conta("Carla D"), [idb, ida] = await junta(a, b);
  const base = { acao: "criar", para: [idb], jogo: "sudoku", modo: "easy", tab: "0001" };
  for (const mau of [{ jogo: "roleta" }, { jogo: "constructor" }, { modo: "dia" }, { tab: "<b>" }, { tab: "zzzz1" }, { para: [] }, { para: ["1"] }, { res: { s: -1, t: 0, p: 0 } }, { res: { s: 1.5, t: 0, p: 0 } }]) await a.du({ ...base, ...mau }, 400);
  let id = (await a.du({ ...base, res: res(400, 90) })).criados[0], d = (await b.ve()).duelos[0];
  assert.deepEqual([d.id, d.amigo, d.meu, d.eu, d.outro.s, d.r], [id, ida, false, null, 400, null]);
  await c.du({ acao: "jogar", id, res: res(9999) }, 404);
  d = (await b.du({ acao: "jogar", id, res: res(400, 80) })).duelos[0]; assert.deepEqual([d.r, d.visto], [1, true], "empate nos pontos: ganha o mais rápido");
  await b.du({ acao: "jogar", id, res: res(1) }); await a.du({ acao: "jogar", id, res: res(9999) }); await a.du({ acao: "anular", id });
  let va = await a.ve(); assert.deepEqual([va.duelos[0].r, va.duelos[0].visto, va.duelos[0].eu.s], [-1, false, 400]); assert.deepEqual([va.amigos[0].v, va.amigos[0].d, va.amigos[0].e], [0, 1, 0]);
  assert.equal((await a.du({ acao: "visto" })).duelos[0].visto, true);
  /* Na Dobra o tempo não desempata. E os dois a entregar ao mesmo tempo só contam uma vez. */
  id = (await a.du({ ...base, jogo: "dobra", modo: "s4" })).criados[0];
  await Promise.all([a.du({ acao: "jogar", id, res: res(500, 10, 64) }), b.du({ acao: "jogar", id, res: res(500, 99, 64) }), b.du({ acao: "jogar", id, res: res(500, 99, 64) })]);
  await a.du({ acao: "jogar", id, res: res(0) });
  va = await a.ve(); assert.equal(va.duelos[0].r, 0); assert.deepEqual([va.amigos[0].v, va.amigos[0].d, va.amigos[0].e], [0, 1, 1]);
  const vb = await b.ve(); assert.deepEqual([vb.amigos[0].v, vb.amigos[0].d, vb.amigos[0].e], [1, 0, 1]);
  /* Limite de duelos por acabar, anular, e apagar a conta leva tudo. */
  for (let i = 0; i < 10; i++) await a.du({ ...base, tab: "00a" + i }); await a.du(base, 409); await b.du({ ...base, para: [ida] }, 409);
  await b.du({ acao: "anular", id: (await b.ve()).duelos[0].id }); await a.du(base);
  assert.equal((await pede("DELETE", "conta", { senha: a.senha }, a.sessao)).s, 204);
  const f = await b.ve(); assert.equal(f.amigos.length + f.duelos.length, 0);
});

test("ranking: só amigos", async () => {
  await import(new URL("../server/lib/validar.js", import.meta.url)); const L = globalThis.SalaLogica.palavras, G = globalThis;
  const certa = L.dailyWord(new Date().toISOString().slice(0, 10), { 4: L.words(G.SALA_SOLUCOES_4), 5: L.words(G.SALA_SOLUCOES), 6: L.words(G.SALA_SOLUCOES_6), 7: L.words(G.SALA_SOLUCOES_7) });
  const a = await conta("Ana R"), b = await conta("Bento R"), c = await conta("Carla R"), dia = new Date().toISOString().slice(0, 10); await junta(a, b);
  for (const [k, x] of [a, b, c].entries()) assert.equal((await pede("POST", "resultado", { jogo: "palavras", modo: "dia", dia, tempo: 30 + k, guesses: [certa] }, x.sessao)).s, 201);
  const q = "ranking?jogo=palavras&modo=dia&dia=" + dia, nomes = r => r.d.lista.map(x => x.alcunha).join();
  assert.equal(nomes(await pede("GET", q + "&amigos=1", null, a.sessao)), "Ana R,Bento R"); assert.equal(nomes(await pede("GET", q + "&amigos=1")), "Ana R,Bento R,Carla R");
  assert.equal((await a.ve()).amigos[0].hoje.palavras.ganhou, true);
});

test("época: a tabela do mês, com os duelos, só entre amigos", async () => {
  const a = await conta("Ana E"), b = await conta("Bento E"), z = await conta("Zé E"), ep = (x, m = "") => pede("GET", "epoca" + m, null, x?.sessao);
  assert.equal((await ep()).s, 401); for (const m of ["2026-11", "2026-13", "x", "2099-01"]) assert.equal((await ep(a, "?mes=" + m)).s, 400, m);
  const so = await ep(a); assert.equal(so.s, 200, JSON.stringify(so.d)); assert.deepEqual(so.d.gente.map(x => [x.alcunha, x.eu, x.pontos]), [["Ana E", true, 0]]);
  const [idb] = await junta(a, b), id = (await a.du({ acao: "criar", para: [idb], jogo: "sudoku", modo: "easy", tab: "0001", res: res(400, 90) })).criados[0];
  assert.deepEqual((await ep(a)).d.gente.map(x => x.pontos), [0, 0], "um duelo por acabar ainda não vale");
  await b.du({ acao: "jogar", id, res: res(500, 80) });
  const va = (await ep(a)).d, vb = (await ep(b)).d; assert.equal(va.fechada, false); assert.deepEqual(va.gente.map(x => [x.pos, x.alcunha, x.eu, x.pontos, x.duelos]), [[1, "Bento E", false, 6, [6, 1, 1]], [2, "Ana E", true, 2, [2, 0, 1]]]);
  assert.deepEqual(vb.gente.map(x => x.pontos), [6, 2], "os pontos são os mesmos nas duas tabelas"); assert.equal((await ep(z)).d.gente.length, 1);
});

test("fantasmas: só o recebe quem falta jogar, e desaparecem com o duelo", async () => {
  const a = await conta("Ana F"), b = await conta("Bento F"), c = await conta("Carla F"), [idb, ida] = await junta(a, b), f = "1:3.a;5.1k;", vem = (x, id) => pede("POST", "duelos", { acao: "fantasma", id }, x.sessao);
  const base = { acao: "criar", para: [idb], jogo: "sudoku", modo: "easy", tab: "0001" }, cria = async o => (await a.du({ ...base, ...o })).criados[0], doBento = async id => (await b.ve()).duelos.find(d => d.id === id).f;
  let id = await cria({ res: res(400), f }); assert.equal(await doBento(id), true); assert.equal((await a.ve()).duelos[0].f, false, "o meu próprio não conta");
  assert.deepEqual((await vem(b, id)).d, { fantasma: f }); for (const x of [a, c]) assert.equal((await vem(x, id)).s, 404); assert.equal((await pede("POST", "duelos", { acao: "fantasma", id })).s, 401);
  await b.du({ acao: "jogar", id, res: res(500), f }); assert.equal((await vem(b, id)).s, 404); assert.equal((await vem(a, id)).s, 404, "duelo acabado, sem fantasma");
  /* Um registo que não presta fica de fora, mas o resultado conta. */
  for (const mau of ["<b>", "1:", "2:R5", "1:3.a", "1:3.a;" + "x".repeat(9000), 7, ["1:3.a;"], { a: 1 }]) { id = await cria({ res: res(400), f: mau }); assert.equal(await doBento(id), false, JSON.stringify(mau).slice(0, 20)); await a.du({ acao: "anular", id }); }
  /* Quem é desafiado joga primeiro; repetir a entrega não troca o registo. */
  id = await cria({ jogo: "cobra", modo: "normal" }); await b.du({ acao: "jogar", id, res: res(20), f: "2:R5+U3" }); await b.du({ acao: "jogar", id, res: res(20), f: "2:L1" }); assert.equal((await vem(a, id)).d.fantasma, "2:R5+U3");
  await a.du({ acao: "anular", id }); assert.equal((await vem(a, id)).s, 404);
  /* Sem resultado não há registo; e deixar de ser amigos ou apagar a conta leva-o. */
  assert.equal(await doBento(await cria({ f })), false); id = await cria({ res: res(1), f }); await b.am({ acao: "remover", id: ida }); assert.equal((await vem(b, id)).s, 404);
});

test("fantasmas: o registo escreve-se, lê-se e não se deixa enganar", () => {
  const F = globalThis.SalaLogica.fantasma, p = [[1, 2], [5, 9], [40, 3]]; assert.deepEqual(F.le(F.escreve(p)), p); assert.deepEqual([0, 1, 4, 5, 99].map(t => F.valorEm(p, t)), [0, 2, 2, 9, 3]);
  const longo = F.escreve(Array.from({ length: 5000 }, (_, i) => [i, i * 40])); assert.ok(F.valido("dobra", longo)); assert.deepEqual(F.le(longo).at(-1), [4999, 199960]);
  const o = { n: 20, corpo: [[10, 6], [10, 5], [10, 4]], mult: 2, ritmo: () => 100 }, e = F.eletrico("2:R2+U1*L1", o); e.anda(0); assert.deepEqual(e.corpo[0], [10, 7], "parte logo"); e.anda(1000);
  assert.deepEqual([e.corpo[0], e.pontos, e.passageiros, e.corpo.length, e.fim], [[9, 7], 120, 1, 6, true]);
  const t = Date.now(), m = F.eletrico("2:" + "Rzzz".repeat(1900), o); m.anda(1e9); assert.ok(m.fim && Date.now() - t < 1500, "um registo enorme não pára a app");
});

const transborda = p => p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("#modal-body")].map(b => b.scrollWidth - b.clientWidth)));
const entra = c => ({ online: { alcunha: c.alcunha, sessao: c.sessao }, "duelPass:off": true });
const semAjuda = Object.fromEntries(["sudoku", "dobra", "palavras", "minas", "cobra", "soli"].map(g => ["seenHelp:" + g, true]));
/* Acaba o jogo aberto com o resultado dado, pelo mesmo caminho dos jogos. */
const acaba = (p, s) => p.evaluate(s => { const m = location.hash.match(/\d+$/)[0], x = JSON.parse(localStorage.getItem("sde:amigos")).duelos.find(d => d.id === +m), D = Sala.amigos.abrir(x.id); Sala.finish({ game: D.g, score: s, time: 50, won: true, duel: D, breakdown: [["Base", String(s)]] }); }, s);

test("na app: convite, criar conta, desafiar, jogar, resultado e desforra, entre dois aparelhos", async () => {
  const a = await conta("Ana App"), pa = await pagina(A.b, URL0, { guardado: { ...entra(a), ...semAjuda } });
  await pa.p.locator("#m-amigos").click(); await pa.p.getByRole("button", { name: "Convidar por link" }).click();
  const cod = await pa.p.locator(".duel-code").textContent();
  /* Do outro lado, alguém sem conta abre o link. */
  const pb = await pagina(A.b, URL0, { largura: 1280, tema: "dark", guardado: { "duelPass:off": true, ...semAjuda }, caminho: "#/amigo/" + cod }), p = pb.p;
  await p.getByText("quer juntar-te aos amigos").waitFor(); await p.getByRole("button", { name: "Criar conta" }).click();
  await p.locator("#ol-nick").fill("Bento App"); await p.locator("#ol-pw").fill(crypto.randomUUID()); await p.locator("#ol-age").check(); await p.locator("#modal-foot").getByRole("button", { name: "Criar conta" }).click();
  await p.getByRole("button", { name: "Já guardei" }).click(); await p.getByRole("button", { name: "Desafiar Ana App" }).waitFor();
  /* O Bento desafia a Ana para um Sudoku e joga logo; o tabuleiro abre como duelo. */
  await p.getByRole("button", { name: "Desafiar Ana App" }).click(); await p.locator(".am-jogos button", { hasText: "Dobra" }).click(); await p.getByRole("button", { name: "Enviar e jogar" }).click();
  await p.locator(".duel-tag").getByText("Ana App ainda não jogou").waitFor(); await acaba(p, 300); await p.getByText("Falta Ana App jogar").waitFor();
  /* A Ana vê-o na lista, com o que tem de bater, e ganha. */
  await pa.p.evaluate(() => Sala.modal.close(true)); await pa.p.locator("#m-amigos").click();
  await pa.p.getByText("Para bater: 300 pts").waitFor(); assert.ok(await transborda(pa.p) <= 0);
  await pa.p.getByRole("button", { name: "Jogar o duelo de Dobra com Bento App" }).click(); await pa.p.locator(".duel-tag").getByText("Para bater: 300 pts").waitFor();
  await pa.p.waitForFunction(() => JSON.parse(localStorage.getItem("sde:amigos")).duelos[0].eu === null);
  await acaba(pa.p, 450); await pa.p.getByText("Ganhaste o duelo").first().waitFor();
  /* O resultado volta ao Bento como novidade; a desforra abre outro tabuleiro. */
  await p.getByRole("button", { name: "Amigos", exact: true }).click(); await p.locator(".am-l .chip", { hasText: "Novo" }).waitFor(); await p.getByText("300 contra 450 pts").waitFor(); assert.ok(await transborda(p) <= 0);
  await p.getByText("300 contra 450 pts").click(); await p.getByRole("button", { name: "Desforra" }).click(); await p.locator(".duel-tag").waitFor();
  assert.deepEqual([(await a.ve()).amigos[0].v, (await a.ve()).duelos.length], [1, 2]);
  assert.deepEqual(pa.erros, []); assert.deepEqual(pb.erros, []); await pa.c.close(); await pb.c.close();
});

test("na app: sem rede o resultado fica em fila, e o fim de um jogo escolhe a quem mandar", async () => {
  const a = await conta("Ana Off"), b = await conta("WWWWWWWWWWWWWWWW"), [idb, ida] = await junta(a, b);
  await b.du({ acao: "criar", para: [ida], jogo: "palavras", modo: "livre", tab: "conta" }); await b.du({ acao: "criar", para: [ida], jogo: "palavras", modo: "livre", tab: "pinga" });
  const { p, c, erros } = await pagina(A.b, URL0, { largura: 320, guardado: { ...entra(a), ...semAjuda } });
  await p.locator("#m-amigos small", { hasText: "2 duelos à tua espera" }).waitFor(); await p.locator("#m-amigos").click(); await p.locator(".am-l").first().waitFor(); assert.ok(await transborda(p) <= 0, "passa da largura a 320 px");
  const ids = (await a.ve()).duelos.map(d => d.id);
  /* Dois duelos do mesmo jogo a meio: saltar de um para o outro não perde as jogadas. */
  const vai = async id => { await p.evaluate(i => { Sala.modal.close(true); location.hash = "#/amigos/" + i; }, id); await p.locator(".duel-tag").waitFor(); };
  await vai(ids[0]); for (const l of "tempo") await p.keyboard.press(l); await p.keyboard.press("Enter"); await p.waitForFunction(() => JSON.parse(localStorage.getItem("sde:palavras")).games.duelo.guesses.length === 1);
  await vai(ids[1]); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("sde:palavras")).games.duelo.guesses.length === 0 || JSON.parse(localStorage.getItem("sde:duelos:meio")) !== null), true);
  await vai(ids[0]); await p.evaluate(() => dispatchEvent(new Event("pagehide"))); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("sde:palavras")).games.duelo.guesses.length), 1);
  await c.setOffline(true); await acaba(p, 800); await p.getByText("fica guardado e segue quando houver rede").waitFor(); assert.equal((await a.ve()).duelos.find(d => d.id === ids[0]).eu, null);
  await c.setOffline(false); await p.waitForFunction(() => !JSON.parse(localStorage.getItem("sde:amigos:fila")).length); assert.equal((await a.ve()).duelos.find(d => d.id === ids[0]).eu.s, 800);
  /* "Desafiar" no fim de um jogo. */
  await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor(); await p.evaluate(() => { Sala.finish({ game: "dobra", diff: "s4", diffLabel: "4 × 4", score: 1200, time: 70, challenge: { d: "s4", b: "00zz", p: 128 } }); });
  await p.getByRole("button", { name: "Desafiar" }).click(); await p.locator(".am-esc").click(); await p.getByRole("button", { name: "Enviar" }).click(); await p.getByText("Desafio enviado").waitFor();
  const d = (await b.ve()).duelos.find(x => x.jogo === "dobra"); assert.deepEqual([d.tab, d.outro.s, d.outro.p, d.eu], ["00zz", 1200, 128, null]);
  assert.deepEqual(erros.filter(e => !/Failed to load|ERR_INTERNET/.test(e)), []); await c.close();
});

test("na app: uma resposta atrasada não apaga o que chegou depois dela", async () => {
  const a = await conta("Ana Tarde"), b = await conta("Bento Tarde"), cod = (await pede("POST", "convite", {}, b.sessao)).d.codigo;
  const { p, c, erros } = await pagina(A.b, URL0, { guardado: { ...entra(a), ...semAjuda } }); await p.waitForFunction(() => localStorage.getItem("sde:amigos"));
  /* O servidor responde ao primeiro pedido antes de os dois serem amigos, mas a resposta só chega quando já o são. */
  let lida, solta, n = 0; const leu = new Promise(r => { lida = r; }), chega = new Promise(r => { solta = r; });
  await p.route("**/api/amigos?dia=*", async r => { const primeiro = !n++, x = await r.fetch(); if (primeiro) { lida(); await chega; } await r.fulfill({ response: x }); });
  await p.locator("#m-amigos").click(); await leu; await p.locator("#am-nome").fill(cod); await p.getByRole("button", { name: "Juntar", exact: true }).click(); await p.getByRole("button", { name: "Desafiar Bento Tarde" }).waitFor();
  const volta = p.waitForResponse(r => r.url().includes("/api/amigos?dia=")); solta(); await volta; await p.waitForTimeout(400);
  assert.equal(await p.getByRole("button", { name: "Desafiar Bento Tarde" }).count(), 1); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("sde:amigos")).amigos.length), 1);
  assert.ok(n > 1, "a resposta velha não serve: pergunta outra vez"); assert.deepEqual(erros, []); await c.close();
});

test("na app: o fantasma no Elétrico e na Dobra, do primeiro jogo ao segundo", async () => {
  const a = await conta("Ana Vulto"), b = await conta("Bento Vulto"), [idb] = await junta(a, b), tab = "0abc";
  const ids = []; for (const [jogo, modo] of [["cobra", "rapida"], ["dobra", "s3"]]) ids.push((await a.du({ acao: "criar", para: [idb], jogo, modo, tab })).criados[0]);
  const abre = async (x, id) => { const o = await pagina(A.b, URL0, { guardado: { ...entra(x), ...semAjuda } }); await o.p.waitForFunction(() => JSON.parse(localStorage.getItem("sde:amigos") || "{}").duelos?.length === 2); await o.p.evaluate(i => { location.hash = "#/amigos/" + i; }, id); await o.p.locator(".duel-tag").waitFor(); return o; };
  /* O primeiro vai direito ao primeiro passageiro e depois contra a parede. */
  const r = globalThis.SalaLogica.rng("cobra:" + tab + ":a:0"), i = r() * 400 | 0, [l, c] = [i / 20 | 0, i % 20]; assert.ok(c > 7 && l !== 10, "a semente do teste tem de dar um passageiro à frente: " + l + "," + c);
  let { p, c: ctx, erros } = await abre(a, ids[0]); assert.equal(await p.locator(".fan").count(), 0, "quem joga primeiro não tem fantasma");
  const casa = 85, espera = n => p.clock.runFor(Math.round(n * casa));
  /* Com o relógio parado entre os passos: num computador ocupado, o elétrico andava mais do que o teste mandava. */
  await p.clock.pauseAt(await p.evaluate(() => Date.now() + 300)); await p.keyboard.press("ArrowRight"); await espera(c - 6 - .5); await p.keyboard.press(l < 10 ? "ArrowUp" : "ArrowDown"); await espera(25); await p.clock.runFor(2500); await p.clock.resume();
  await p.getByText("Falta Bento Vulto jogar").waitFor(); const g = await p.evaluate(() => JSON.parse(localStorage.getItem("sde:cobra:duelo"))); assert.ok(g.score >= 30, "não apanhou o passageiro"); await p.waitForFunction(() => !JSON.parse(localStorage.getItem("sde:amigos:fila") || "[]").length); assert.deepEqual(erros, []); await ctx.close();
  /* O segundo vê-o andar, mesmo sem rede; no fim os pontos são os dele. */
  ({ p, c: ctx, erros } = await abre(b, ids[0])); await p.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("sde:fantasmas") || "{}")).length === 1); await ctx.setOffline(true);
  await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowUp"); for (const k of ["Right", "Down", "Left", "Up", "Right", "Down", "Left", "Up", "Right", "Down", "Left", "Up"]) { await espera(4); await p.keyboard.press("Arrow" + k); }
  await p.locator(".fan .ele small", { hasText: /pts|acabou/ }).waitFor(); assert.ok(await transborda(p) <= 0); await p.locator(".fan .ele small", { hasText: "acabou" }).waitFor(); await p.getByText("Ana Vulto acabou aqui, com " + g.score + " pts.").waitFor();
  await p.locator(".fan-b").click(); assert.equal(await p.locator(".fan .ele").isVisible(), false); await p.locator(".fan-b", { hasText: "Mostrar" }).click(); assert.deepEqual(erros.filter(e => !/Failed to load|ERR_INTERNET/.test(e)), []); await ctx.close();
  /* Dobra: a faixa diz os pontos do outro ao mesmo segundo. */
  await b.du({ acao: "jogar", id: ids[1], res: { s: 500, t: 9, p: 64, w: true }, f: "1:2.8;3.28;4.dw;" }); ({ p, c: ctx, erros } = await abre(a, ids[1])); await p.waitForFunction(() => localStorage.getItem("sde:fantasmas")?.includes("1:"));
  await p.keyboard.press("ArrowLeft"); await p.clock.runFor(400); await p.keyboard.press("ArrowUp"); await p.keyboard.press("ArrowRight"); await p.clock.runFor(5700); await p.locator(".fan .ele small", { hasText: "80 pts" }).waitFor(); await p.clock.runFor(5000); await p.locator(".fan .ele small", { hasText: "acabou aos 0:09" }).waitFor(); assert.deepEqual(erros, []); await ctx.close();
});

/* A passagem de um piloto da casa, como a manda o aparelho. */
const passagem = (troco, arte) => { const R = globalThis.SalaLogica.rali; R.usa(troco); const v = R.daCasa(arte); return { ...v, res: { s: 600000 - v.ms, t: Math.round(v.ms / 1000), p: 0, w: 1 } }; };

test("Rali: o servidor repete a passagem dos duelos e só aceita a que chega à meta no tempo que diz", async () => {
  const a = await conta("Ana Rali"), b = await conta("Bento Rali"), [idb] = await junta(a, b), x = passagem("xisto", .8), y = passagem("xisto", .9), base = { acao: "criar", para: [idb], jogo: "rali", modo: "xisto", tab: "0r4l" };
  for (const mau of [{ res: x.res }, { res: { ...x.res, s: x.res.s + 1 }, f: x.log }, { res: y.res, f: x.log }, { res: x.res, f: x.log.slice(0, -2) }, { res: x.res, f: x.log + "AA" }, { res: x.res, f: "1:3.a;" }, { res: x.res, f: "A".repeat(36002) }, { res: x.res, f: x.log, modo: "lua" }, { modo: "roma" }]) await a.du({ ...base, ...mau }, 400);
  assert.equal((await a.ve()).duelos.length, 0);
  const id = (await a.du({ ...base, res: { ...x.res, t: 1, p: 9 }, f: x.log })).criados[0], d = (await b.ve()).duelos[0]; assert.deepEqual([d.f, d.outro.s, d.outro.t, d.outro.p], [true, x.res.s, x.res.t, 0], "do aparelho só conta o que o servidor confirma");
  assert.equal((await b.du({ acao: "fantasma", id })).fantasma, x.log);
  await b.du({ acao: "jogar", id, res: { ...y.res, s: 599999 }, f: y.log }, 400); assert.equal((await b.ve()).duelos[0].eu, null, "recusada, fica por jogar");
  assert.equal((await b.du({ acao: "jogar", id, res: y.res, f: y.log })).duelos[0].r, 1); await b.du({ acao: "jogar", id, res: x.res }); await b.du({ acao: "fantasma", id }, 404);
});

test("Rali: desafiar com o melhor tempo, o carro do amigo na estrada e o resultado dos dois lados", async () => {
  const a = await conta("Ana Volante"), b = await conta("Bento Volante"); await junta(a, b); const x = passagem("costa", .8), y = passagem("costa", .9), ajuda = { ...semAjuda, "seenHelp:rali": true };
  const pa = await pagina(A.b, URL0, { guardado: { ...entra(a), ...ajuda, rali: { troco: "costa", trocos: { costa: { melhor: { ms: x.ms, parciais: [50000, 100000] } } } }, "rali:passagem:costa": { log: x.log } } }), pronto = p => p.evaluate(() => { window.J = () => Sala.gameById("rali").jogo()._; });
  await semPintar(pa.p); await pronto(pa.p); await pa.p.waitForFunction(() => JSON.parse(localStorage.getItem("sde:amigos") || "{}").amigos?.length === 1); await pa.p.evaluate(() => { location.hash = "#/rali"; }); await pa.p.locator('.ra[data-modo="menu"]').waitFor({ timeout: 90000 });
  await pa.p.getByRole("button", { name: "Desafiar" }).click(); await pa.p.locator("#modal").getByText("fizeste 1:").waitFor(); await pa.p.locator(".am-esc").click(); await pa.p.getByRole("button", { name: "Enviar" }).click(); await pa.p.getByText("Desafio enviado").waitFor();
  /* O outro joga sem rede: o carro já veio com a lista, o tempo a bater está na tabela, e desistir a meio não conta. */
  const { p, c, erros } = await pagina(A.b, URL0, { guardado: { ...entra(b), ...ajuda } }); await semPintar(p); await pronto(p); await p.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("sde:fantasmas") || "{}")).length === 1);
  await p.locator("#m-amigos").click(); const tempo = await p.evaluate(s => Sala.duel.pts("rali", s), x.res.s); await p.getByText("Para bater: " + tempo).waitFor(); await p.getByRole("button", { name: "Jogar o duelo de Rali com Ana Volante" }).click(); await p.locator('.ra[data-modo="menu"]').waitFor({ timeout: 90000 });
  assert.equal(await p.locator(".ra-linha.amigo").getAttribute("aria-checked"), "true"); assert.match(await p.locator(".ra-linha.amigo").textContent(), new RegExp("Ana Volante" + tempo)); assert.equal(await p.locator(".ra-pistas button").count(), 0, "o troço é o do desafio");
  assert.equal(await p.evaluate(() => J().troco), "costa"); await c.setOffline(true); await p.evaluate(() => { J().parte(); J().avanca(3000, .5); }); assert.deepEqual(await p.evaluate(() => [J().fan.id, J().fan.r.ms]), ["amigo", x.ms]); await p.evaluate(() => J().menu()); assert.equal(await p.evaluate(() => localStorage.getItem("sde:amigos:fila")), null);
  await p.evaluate(() => { J().parte(); J().avanca(18000, .9); }); await p.getByText("Ganhaste o duelo").first().waitFor(); await p.getByText("fica guardado e segue quando houver rede").waitFor(); assert.ok(await transborda(p) <= 0);
  await c.setOffline(false); await p.waitForFunction(() => !JSON.parse(localStorage.getItem("sde:amigos:fila")).length); const d = (await a.ve()).duelos[0]; assert.deepEqual([d.r, d.visto, d.outro.s, d.eu.s], [-1, false, y.res.s, x.res.s]);
  /* Entregue o duelo, a passagem ficou também como recorde, e as seguintes já não contam para ele. */
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("sde:rali")).trocos.costa.melhor.ms), y.ms); await p.evaluate(() => { Sala.modal.close(true); J().menu(); }); await p.getByText("está entregue").waitFor(); await p.evaluate(() => { J().parte(); J().avanca(18000, .8); J().mostraFim(); }); assert.equal(await p.evaluate(() => Sala.modal.isOpen), false);
  assert.notEqual(await p.evaluate(() => JSON.parse(localStorage.getItem("sde:rali")).troco), "costa", "o troço de sempre continua o mesmo");
  await pa.p.evaluate(() => { location.hash = ""; }); await pa.p.evaluate(() => Sala.amigos.atualiza(true)); await pa.p.locator("#m-amigos").click(); await pa.p.getByText(" contra ").first().click(); await pa.p.getByText("Ganhou Bento Volante").waitFor(); assert.doesNotMatch(await pa.p.locator("#modal-body").textContent(), /pts/);
  await pa.p.getByRole("button", { name: "Desforra" }).click(); await pa.p.locator('.ra[data-modo="menu"]').waitFor({ timeout: 90000 }); await pa.p.getByText("que ainda não jogou").waitFor();
  assert.deepEqual(erros.filter(e => !/Failed to load|ERR_INTERNET/.test(e)), []); assert.deepEqual(pa.erros, []); await c.close(); await pa.c.close();
});

test("Rali: por link e por código vai o tempo, sem o carro", async () => {
  const { p, c, erros } = await pagina(A.b, URL0, { guardado: { ...semAjuda, "seenHelp:rali": true, "duelPass:off": true, definicoes: {} } }); await semPintar(p);
  const [cod, D] = await p.evaluate(() => { const x = { d: "vinhas", b: "0001", s: 600000 - 131234, t: 131, p: 0, w: 1 }, k = Sala.duelCode.encode("rali", x, "Ana"); return [k, Sala.duelCode.decode(k).D]; }); assert.match(cod, /^RAL-/); assert.deepEqual([D.d, D.b, D.s, D.t], ["vinhas", "0001", 468766, 131]);
  await p.evaluate(k => { window.J = () => Sala.gameById("rali").jogo()._; location.hash = "#/d/" + k; }, cod); await p.locator('.ra[data-modo="menu"]').waitFor({ timeout: 90000 }); assert.match(await p.locator(".ra-linha.amigo").textContent(), /Ana2:11\.234/); assert.equal(await p.locator(".ra-linha.amigo").isDisabled(), true);
  await p.evaluate(() => { J().parte(); J().avanca(18000, .7); }); await p.getByText("Duelo perdido").waitFor(); await p.getByRole("button", { name: "Devolver desafio" }).waitFor(); assert.doesNotMatch(await p.locator("#modal-body").textContent(), /pts/); assert.deepEqual(erros, []); await c.close();
});

test("todos os jogos com duelo abrem a partir da lista", async () => {
  const a = await conta("Ana Jogos"), b = await conta("Bento Jogos"), [idb] = await junta(a, b);
  const { p, c, erros } = await pagina(A.b, URL0, { guardado: { ...entra(a), ...semAjuda } });
  await p.waitForFunction(() => JSON.parse(localStorage.getItem("sde:amigos") || "{}").amigos?.length === 1);
  for (const [nome, modo] of [["Sudoku", "Médio"], ["Palavras", "7 letras"], ["Elétrico", "Rápida livre"], ["Minas", "Extremo"], ["Solitário", null], ["Dobra", null]]) {
    await p.evaluate(() => { Sala.modal.close(true); location.hash = ""; }); await p.locator("#m-amigos").click(); await p.getByRole("button", { name: "Desafiar Bento Jogos" }).click();
    await p.locator(".am-jogos button", { hasText: nome }).click(); if (modo) { const m = p.locator(".am-dif button", { hasText: modo }); if (await m.count()) await m.click(); }
    assert.ok(await transborda(p) <= 0, nome); await p.getByRole("button", { name: "Enviar e jogar" }).click(); await p.locator(".duel-tag").waitFor();
    assert.match(await p.locator("#g-title").textContent(), new RegExp("Duelo · " + nome));
  }
  assert.equal((await b.ve()).duelos.length, 6); assert.deepEqual(erros, []); await c.close();
});

test("Onda gigante: o servidor repete a onda dos duelos, o amigo surfa ao lado e ganha quem fizer mais pontos", async () => {
  const S = globalThis.SalaLogica.onda, faz = arte => { S.usa("farol"); const v = S.daCasa(arte); return { log: v.log, res: { s: v.pts, t: Math.round(v.c.t), p: 0, w: 1 } }; }, x = faz(.7), y = faz(.9); assert.ok(y.res.s > x.res.s);
  const a = await conta("Ana Maresia"), b = await conta("Bento Maresia"), [idb] = await junta(a, b), base = { acao: "criar", para: [idb], jogo: "onda", modo: "farol", tab: "0nd4" };
  for (const mau of [{ res: x.res }, { res: { ...x.res, s: x.res.s + 1 }, f: x.log }, { res: y.res, f: x.log }, { res: x.res, f: x.log.slice(0, -2) }, { res: x.res, f: x.log + "A" }, { res: x.res, f: "1:3.a;" }, { res: x.res, f: "A".repeat(8002) }, { res: x.res, f: x.log, modo: "laje" }, { modo: "roma" }]) await a.du({ ...base, ...mau }, 400);
  await a.du({ ...base, res: { ...x.res, t: 1, p: 9 }, f: x.log }); assert.deepEqual([(await b.ve()).duelos[0].outro.s, (await b.ve()).duelos[0].outro.t], [x.res.s, x.res.t], "do aparelho só conta o que o servidor confirma");
  const { p, c, erros } = await pagina(A.b, URL0, { guardado: { ...entra(b), ...semAjuda, "seenHelp:onda": true } }); await semPintar(p); await p.evaluate(() => { window.J = () => Sala.gameById("onda").jogo()._; }); await p.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("sde:fantasmas") || "{}")).length === 1);
  await p.locator("#m-amigos").click(); await p.getByRole("button", { name: "Jogar o duelo de Onda gigante com Ana Maresia" }).click(); await p.locator('.og[data-modo="menu"]').waitFor({ timeout: 90000 }); assert.match(await p.locator(".og-tabela .amigo").textContent(), /Ana Maresia/); assert.equal(await p.locator(".og-ondas button").count(), 0, "a onda é a do desafio");
  await p.evaluate(() => { J().parte(); J().avanca(900, .5); }); assert.deepEqual(await p.evaluate(() => [J().onda, J().fan.nome, J().fan.r.pts]), ["farol", "Ana Maresia", x.res.s]); await p.evaluate(() => J().menu()); assert.equal((await b.ve()).duelos[0].eu, null, "desistir a meio não conta");
  await p.evaluate(() => { J().parte(); J().avanca(6600, .9); J().mostraFim(); }); await p.getByText("Ganhaste o duelo").first().waitFor(); assert.ok(await transborda(p) <= 0); await p.waitForFunction(() => !JSON.parse(localStorage.getItem("sde:amigos:fila") || "[]").length);
  const d = (await a.ve()).duelos[0]; assert.deepEqual([d.r, d.outro.s, d.eu.s], [-1, y.res.s, x.res.s]); assert.deepEqual(erros, []); await c.close();
});
