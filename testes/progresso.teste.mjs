/* O progresso na conta: as regras para juntar dois aparelhos, o servidor a sério (base local do wrangler) e a app em dois browsers separados. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import "../js/logic/base.js";
import "../js/logic/progresso.js";
import { arranca, pagina } from "./ajuda.mjs";
const { junta, vai, limpa, repoe, COMUM, DO_APARELHO } = SalaLogica.progresso, copia = x => JSON.parse(JSON.stringify(x));
const PORTA = 8807, URL0 = "http://127.0.0.1:" + PORTA + "/", dir = fs.mkdtempSync(path.join(os.tmpdir(), "sala-progresso-")), estado = path.join(dir, "estado"), site = path.join(dir, "site");
const W = path.resolve("node_modules/wrangler/bin/wrangler.js"), env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
let proc, A;
before(async () => {
  fs.mkdirSync(site); for (const f of ["_headers", "index.html", "privacidade.html", "sw.js", "manifest.webmanifest", "css", "js", "img", "fonts", "icone-senha-192.png"]) fs.cpSync(f, path.join(site, f), { recursive: true });
  for (const f of ["wrangler.toml", "functions", "server", "js"]) fs.cpSync(f, path.join(dir, f), { recursive: true });
  /* A tabela do progresso não se cria aqui de propósito: o servidor tem de a criar sozinho. */
  for (const f of ["server/visitas.sql", "server/online.sql", "server/moderacao.sql"]) execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--file", f, "--yes"], { env, cwd: dir, stdio: "pipe" });
  proc = spawn(process.execPath, [W, "pages", "dev", site, "--port", String(PORTA), "--ip", "127.0.0.1", "--inspector-port", String(PORTA + 1000), "--persist-to", estado], { env, cwd: dir, stdio: "pipe" }); let log = ""; proc.stdout.on("data", d => log += d); proc.stderr.on("data", d => log += d);
  for (let i = 0; ; i++) { try { if ((await fetch(URL0 + "api/ranking?jogo=sudoku&modo=easy")).ok) break; } catch (e) {} if (i > 90) throw new Error("O servidor não arrancou:\n" + log.slice(-1500)); await new Promise(r => setTimeout(r, 1000)); }
  A = await arranca();
}, { timeout: 180000 });
after(async () => { await A?.fim(); if (proc?.pid) { if (process.platform === "win32") try { execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" }); } catch (e) {} else proc.kill("SIGTERM"); } await new Promise(r => setTimeout(r, 1500)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (e) {} });

const pede = async (m, c, corpo, sessao) => { const r = await fetch(URL0 + "api/" + c, { method: m, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao ? { Authorization: "Bearer " + sessao } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined }), t = await r.text(); return { s: r.status, d: t && r.headers.get("content-type")?.includes("json") ? JSON.parse(t) : null }; };
const conta = async alcunha => { const senha = crypto.randomUUID(), { s, d } = await pede("POST", "conta", { alcunha, senha, idade: true }); assert.equal(s, 201, JSON.stringify(d)); return { alcunha, senha, sessao: d.sessao }; };

/* ---------- As regras ---------- */
const st = (played, won, o = {}) => ({ played, won, streak: 0, best: 0, tSum: 0, tN: 0, tBest: 0, sSum: 0, sBest: 0, tAll: 0, ...o }), rec = (id, score, time = 10) => ({ id, score, time, date: "2026-12-01T00:00:00.000Z", name: "Eu" });

test("todas as chaves que a app guarda têm destino marcado", () => {
  const js = [], anda = d => fs.readdirSync(d, { withFileTypes: true }).forEach(f => f.isDirectory() ? f.name !== "vendor" && f.name !== "data" && anda(path.join(d, f.name)) : f.name.endsWith(".js") && js.push(path.join(d, f.name))); anda("js");
  const jogos = new Set(js.flatMap(f => [...fs.readFileSync(f, "utf8").matchAll(/registerGame\(\{\s*id: "(\w+)"/g)].map(m => m[1]))), sem = [];
  for (const f of js) for (const [, k] of fs.readFileSync(f, "utf8").matchAll(/\bstore\.set\("([^":]+)/g)) if (!COMUM.includes(k) && !DO_APARELHO.includes(k) && !jogos.has(k) && !["bolide", "rali", "onda", "divida", "fuga", "dobra", "nata", "sueca", "bisca", "domino"].includes(k)) sem.push(k + " (" + f + ")");
  assert.deepEqual(sem, [], "decide em js/logic/progresso.js: COMUM (segue com a conta) ou DO_APARELHO (fica)");
  for (const k of ["online", "online:fila", "amigos", "avisos", "epoca", "fantasmas", "sudoku:duelo", "duelos:meio", "sala3dLenta", "desconhecida"]) assert.equal(vai(k, ["sudoku"]), false, k);
  for (const k of ["rank", "sudoku", "sudoku:dia", "seenHelp:minas", "settings"]) assert.equal(vai(k, ["sudoku"]), true, k);
  assert.equal(vai("bolide:sala", ["bolide"]), false, "o bilhete de uma sala de corridas é deste aparelho"); assert.equal(vai("bolide:volta:linha", ["bolide"]), true);
});

test("juntar pela primeira vez: nada se perde, e as contagens somam", () => {
  const l = { rank: { "minas:easy": [rec("a", 900), rec("b", 500)] }, stats: { minas: { easy: st(5, 3, { tBest: 40, best: 2 }), "*": st(5, 3) } }, painel: { "2026-12-01": { soli: 2 } }, passaporte: { 3: ["2026-12-05", 2, 0] }, trofeus: { v: { minas: ["2026-12-05"] }, visto: { minas: 1 }, du: [1], ep: { "2026-11": 3, "2026-10": 1 } } };
  const r = { rank: { "minas:easy": [rec("c", 700)], "soli:d3": [rec("d", 1)] }, stats: { minas: { easy: st(4, 4, { tBest: 55, best: 4 }), "*": st(4, 4) } }, painel: { "2026-12-01": { soli: 1, minas: 2 } }, passaporte: { 3: ["2026-12-01", 4, 1], 9: ["2026-12-02", 1, 0] }, trofeus: { v: { minas: ["", "2026-12-10"], soli: ["2026-12-01"] }, visto: { minas: 2 }, du: [1, 2], ep: { "2026-11": 2 } } };
  const j = junta(null, l, r); assert.deepEqual(j.rank["minas:easy"].map(e => e.id), ["a", "c", "b"]); assert.equal(j.rank["soli:d3"].length, 1);
  assert.deepEqual([j.stats.minas.easy.played, j.stats.minas.easy.won, j.stats.minas.easy.tBest, j.stats.minas.easy.best], [9, 7, 40, 4]);
  assert.deepEqual(j.painel["2026-12-01"], { soli: 2, minas: 2 }); assert.deepEqual(j.passaporte, { 3: ["2026-12-01", 4, 1], 9: ["2026-12-02", 1, 0] });
  assert.deepEqual(j.trofeus, { v: { minas: ["", "2026-12-10"], soli: ["2026-12-01"] }, visto: { minas: 2 }, du: [1, 2], ep: { "2026-11": 2, "2026-10": 1 } });
  assert.deepEqual(junta(null, {}, r), r); assert.deepEqual(junta(null, l, {}), l);
});

test("com o mesmo progresso levado por código, nada conta a dobrar", () => {
  const comum = { rank: { "minas:easy": [rec("a", 900)] }, stats: { minas: { easy: st(5, 3) } }, duelos: { mine: {}, seen: {}, recent: [], rivals: { ana: { name: "Ana", w: 2, l: 1, e: 0 } } } }, l = copia(comum), r = copia(comum);
  assert.deepEqual(junta(null, l, r), comum); l.stats.minas.easy = st(6, 4); assert.deepEqual([junta(null, l, r).stats.minas.easy.played, junta(null, l, r).duelos.rivals.ana.w], [6, 2]);
});

test("com uma versão em comum, soma só o que cada um fez desde então, seja qual for a ordem", () => {
  const b = { stats: { soli: { d3: st(10, 5) } }, palavras: { mode: "dia", games: {}, streak: 3, bestStreak: 3, lastWin: "2026-12-10", stats: { dia: { played: 3, won: 3, dist: [0, 1, 1, 1, 0, 0] } } } }, l = copia(b), r = copia(b);
  l.stats.soli.d3 = st(12, 6); r.stats.soli.d3 = st(11, 6); assert.deepEqual([junta(b, l, r).stats.soli.d3.played, junta(b, l, r).stats.soli.d3.won], [13, 7]); assert.deepEqual(junta(b, l, r).stats, junta(b, r, l).stats);
  /* Um dia ganho em cada aparelho: a sequência é uma só. */
  Object.assign(l.palavras, { streak: 5, bestStreak: 5, lastWin: "2026-12-12" }); Object.assign(r.palavras, { streak: 1, bestStreak: 3, lastWin: "2026-12-13" });
  for (const j of [junta(b, l, r), junta(b, r, l)]) assert.deepEqual([j.palavras.streak, j.palavras.bestStreak, j.palavras.lastWin], [6, 6, "2026-12-13"]);
  r.palavras.lastWin = "2026-12-20"; assert.equal(junta(b, l, r).palavras.streak, 1, "com dias falhados pelo meio, não");
});

test("um duelo registado nos dois aparelhos conta uma vez", () => {
  const seen = at => ({ "x|ana": { r: 1, at } }), d = (w, s) => ({ duelos: { mine: {}, seen: s, recent: [], rivals: { ana: { name: "Ana", w, l: 0, e: 0, last: 5 } } } });
  assert.equal(junta(null, d(3, seen(5)), d(2, seen(9))).duelos.rivals.ana.w, 4);
});

test("Onda gigante: fica a onda com mais pontos, com o registo dela, e o tubo mais comprido", () => {
  const q = (pts, medalha, tubo) => ({ melhor: { pts, t: 60000, em: pts }, medalha, tubo }), l = { onda: { ondas: { cabo: q(9000, "Ouro", 3), laje: q(2000, "Bronze", 5) }, vezes: 3 }, "onda:passagem:cabo": { log: "L1" }, "onda:passagem:laje": { log: "L2" } }, r = { onda: { ondas: { cabo: q(5000, "Prata", 4), laje: q(6000, "Prata", 1), farol: q(700, "", 0) }, vezes: 2 }, "onda:passagem:cabo": { log: "R1" }, "onda:passagem:laje": { log: "R2" }, "onda:passagem:farol": { log: "R3" } };
  for (const j of [junta(null, l, r), junta(null, r, l)]) { const o = j.onda.ondas; assert.deepEqual([o.cabo.melhor.pts, o.cabo.medalha, o.cabo.tubo, o.laje.melhor.pts, o.laje.medalha, o.laje.tubo, o.farol.melhor.pts, j.onda.vezes], [9000, "Ouro", 4, 6000, "Prata", 5, 700, 5]); assert.deepEqual(["cabo", "laje", "farol"].map(k => j["onda:passagem:" + k].log), ["L1", "R2", "R3"]); }
});

test("Bólide, Rali e Fuga: a melhor volta de cada pista leva o seu fantasma, e o que é do aparelho fica", () => {
  const v = (ms, medalha) => ({ melhor: { ms, parciais: [1, 2] }, medalha });
  const l = { bolide: { ...v(90000, "Prata"), pistas: { linha: v(80000, "Bronze") }, vezes: 2, corridas: { "linha:facil": { vezes: 2, vitorias: 1, pos: 1, de: 10 } } }, "bolide:volta": { e: 1, log: "L1" }, "bolide:volta:linha": { e: 1, log: "L2" }, rali: { trocos: { lua: v(60000, "Ouro") } }, "rali:passagem:lua": { log: "L3" }, fuga: { n: { a: { ms: 100, e: [1, 1, 0] } }, aberto: 2, serie: { n: 2, ult: "2026-12-11" } } };
  const r = { bolide: { ...v(95000, "Bronze"), pistas: { linha: v(70000, "Azulejo") }, vezes: 3, corridas: { "linha:facil": { vezes: 1, vitorias: 0, pos: 3, de: 10 }, "linha:medio": { vezes: 1, vitorias: 0, pos: 4, de: 6 } } }, "bolide:volta": { e: 2, log: "R1" }, "bolide:volta:linha": { e: 2, log: "R2" }, fuga: { n: { a: { ms: 80, e: [1, 0, 1] }, b: { ms: 50, e: [1, 0, 0] } }, aberto: 3, serie: { n: 1, ult: "2026-12-12" } } };
  for (const j of [junta(null, l, r), junta(null, r, l)]) {
    assert.deepEqual([j.bolide.melhor.ms, j.bolide.medalha, j.bolide.pistas.linha.melhor.ms, j.bolide.pistas.linha.medalha], [90000, "Prata", 70000, "Azulejo"]);
    assert.deepEqual([j["bolide:volta"].log, j["bolide:volta:linha"].log, j["rali:passagem:lua"].log], ["L1", "R2", "L3"]); assert.deepEqual(j.bolide.corridas["linha:facil"], { vezes: 3, vitorias: 1, pos: 1, de: 10 });
    assert.deepEqual(j.fuga, { n: { a: { ms: 80, e: [1, 1, 1] }, b: { ms: 50, e: [1, 0, 0] } }, aberto: 3, serie: { n: 3, ult: "2026-12-12" } });
  }
  assert.deepEqual(limpa("rali", { escala: .6, opc: { a: 1 }, vezes: 1 }), { vezes: 1 }); assert.deepEqual(repoe("rali", { vezes: 4 }, { escala: .6, vezes: 1 }), { vezes: 4, escala: .6 });
});

test("Bólide: um campeonato fica inteiro, e de cada nível fica a melhor taça", () => {
  const c = (nivel, voltas, ...r) => ({ nivel, voltas, r }), j = (l, r, b) => junta(b === undefined ? null : { bolide: { camp: b } }, { bolide: { camp: l } }, { bolide: { camp: r } }).bolide.camp, A = "1023456789", B = "0123456789", C = "2103456789";
  /* O mesmo campeonato, mais adiantado num dos aparelhos: continua-se de onde ia. */
  const dois = c("medio", 3, A, B), tres = c("medio", 3, A, B, C); for (const x of [j(dois, tres), j(tres, dois), j(dois, tres, c("medio", 3, A)), j(tres, dois, c("medio", 3, A))]) assert.deepEqual(x, tres);
  /* Dois diferentes nunca se misturam: nem o nível de um com as corridas do outro. */
  const outro = c("dificil", 5, C); assert.deepEqual([j(dois, outro), j(outro, dois), j(outro, tres, dois)], [dois, outro, outro]); assert.deepEqual(j(c("medio", 3, A, C), dois, c("medio", 3, A)), c("medio", 3, A, C));
  /* Um acabado já deu a sua taça: dá o lugar ao que está a meio, e a nenhum. */
  const feito = c("facil", 1, A, B, C, A, B, C); assert.deepEqual([j(feito, dois), j(dois, feito), j(null, dois), j(dois, null), j(null, feito, feito)], [dois, dois, dois, dois, null]);
  const t = (l, r, b) => junta(b ? { bolide: { tacas: b } } : null, { bolide: { tacas: l } }, { bolide: { tacas: r } }).bolide.tacas; assert.deepEqual(t({ facil: 1, medio: 4 }, { medio: 2, extremo: 9 }), { facil: 1, medio: 2, extremo: 9 }); assert.deepEqual(t({ facil: 2 }, { facil: 1 }, { facil: 3 }), { facil: 1 }); assert.deepEqual(t({ facil: 1 }, { facil: 2 }, { facil: 3 }), { facil: 1 });
});

test("jogos a meio, desafio do dia, pastelaria e banca não se misturam", () => {
  const b = { sudoku: { vals: 1 }, minas: { m: 1 } };
  assert.deepEqual(junta(b, { sudoku: { vals: 1 }, minas: { m: 1 } }, { sudoku: { vals: 2 } }), { sudoku: { vals: 2 } }, "avança com o outro, e o que lá acabou acaba aqui");
  assert.deepEqual(junta(b, { sudoku: { vals: 3 }, minas: { m: 1 } }, { sudoku: { vals: 2 }, minas: { m: 1 } }).sudoku, { vals: 3 }, "mudou nos dois: o deste aparelho");
  const dia = (daily, done, time) => ({ "sudoku:dia": { daily, done, time } }); assert.equal(junta(null, dia("2026-12-02", false, 9), dia("2026-12-02", true, 5))["sudoku:dia"].done, true); assert.equal(junta(null, dia("2026-12-03", false, 1), dia("2026-12-02", true, 5))["sudoku:dia"].daily, "2026-12-03");
  assert.equal(junta(null, { nata: { all: 50, last: 2 } }, { nata: { all: 900, last: 1 } }).nata.all, 900);
  const j = junta(null, { casino: { rounds: 0, balance: 1000, started: "a" } }, { casino: { rounds: 9, balance: 400, started: "b" }, bj: { bet: 50 } }); assert.deepEqual([j.casino.balance, j.bj.bet], [400, 50]);
  assert.equal(junta(null, { palavras: { games: { livre: { word: "novo", guesses: [] } } } }, { palavras: { games: { livre: { word: "meio", guesses: ["x"] } } } }).palavras.games.livre.word, "meio");
});

/* ---------- O servidor ---------- */
test("servidor: versões, conflitos, desligar e apagar a conta", async () => {
  const a = await conta("Ana Prog"), b = await conta("Bento Prog"), X = "SDE1.j.abc.AAAA", Y = "SDE1.j.abc.BBBB", p = (m, c, corpo, s = a.sessao) => pede(m, "progresso" + (c || ""), corpo, s);
  assert.equal((await p("GET", "", null, null)).s, 401); assert.equal((await pede("PUT", "progresso", { v: 0, dados: X })).s, 401); assert.equal((await pede("DELETE", "progresso")).s, 401);
  const zero = (await p("GET")).d; assert.equal(zero.v, 0); assert.match(zero.id, /^[0-9a-f]{12}$/); assert.notEqual((await p("GET", "", null, b.sessao)).d.id, zero.id);
  for (const mau of [{}, { v: 0 }, { v: -1, dados: X }, { v: "0", dados: X }, { v: 0, dados: "<b>" }, { v: 0, dados: X + "'" }, { v: 0, dados: "SDE1.j.abc." + "A".repeat(400000) }, { v: 0, dados: { a: 1 } }]) assert.equal((await p("PUT", "", mau)).s, 400, JSON.stringify(mau).slice(0, 60));
  assert.deepEqual((await p("PUT", "", { v: 0, dados: X })).d, { v: 1 }); assert.equal((await p("PUT", "", { v: 0, dados: Y })).s, 409); assert.equal((await p("PUT", "", { v: 7, dados: Y })).s, 409);
  assert.deepEqual((await p("GET")).d, { id: zero.id, v: 1, dados: X }); assert.deepEqual((await p("GET", "?v=1&id=" + zero.id)).d, { id: zero.id, v: 1 }); assert.equal((await p("GET", "?v=1&id=0123456789ab")).d.dados, X, "a mesma versão de outra conta não serve"); assert.equal((await p("GET", "", null, b.sessao)).d.v, 0, "cada conta só vê o seu");
  const dois = await Promise.all([p("PUT", "", { v: 1, dados: X }), p("PUT", "", { v: 1, dados: Y })]); assert.deepEqual(dois.map(r => r.s).sort(), [200, 409]);
  assert.equal((await p("DELETE")).s, 204); assert.deepEqual((await p("GET")).d, { id: zero.id, v: 3, desligado: true }); assert.equal((await p("PUT", "", { v: 3, dados: X })).s, 409);
  await p("PUT", "", { ligar: true }); assert.deepEqual((await p("GET")).d, { id: zero.id, v: 3 }); assert.deepEqual((await p("PUT", "", { v: 3, dados: X })).d, { v: 4 });
  assert.equal((await pede("DELETE", "conta", { senha: a.senha }, a.sessao)).s, 204);
  const sql = JSON.parse(execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--command", "SELECT COUNT(*) AS n FROM progresso", "--json"], { env, cwd: dir }).toString()); assert.equal(sql[0].results[0].n, 0, "apagar a conta apaga o progresso");
});

/* ---------- A app em dois aparelhos ---------- */
const abre = (c, guardado = {}, o = {}) => pagina(A.b, URL0, { parado: true, semRelogio: true, guardado: { "seenHelp:dobra": true, "seenHelp:cobra": true, ...(c ? { online: { alcunha: c.alcunha, sessao: c.sessao } } : {}), ...guardado }, ...o });
const sinc = p => p.evaluate(() => Sala.progresso.sinc()), ve = (p, k) => p.evaluate(k => Sala.store.get(k, null), k), poe = (p, k, v) => p.evaluate(([k, v]) => Sala.store.set(k, v), [k, v]);
const HOJE = "2026-12-20", jogos = { rank: { "minas:easy": [{ ...rec("m1", 900), name: "Ana" }] }, stats: { minas: { easy: st(3, 2), "*": st(3, 2) } }, painel: { [HOJE]: { soli: 2 } }, rali: { trocos: { lua: { melhor: { ms: 90000, parciais: [1, 2] }, medalha: "Ouro" } }, escala: .6, opc: { som: 1 } }, "rali:passagem:lua": { log: "abc" }, bolide: { camp: { nivel: "medio", voltas: 3, r: ["1023456789"] }, tacas: { facil: 1 } }, "bolide:sala": { codigo: "ABC2345", b: "x", nome: "Ana", em: 1 }, nata: { p: 5, tot: 5000, all: 5000, own: [3], up: [], rec: 0, taps: 9, founded: 0, last: 1766000000000 } };

test("um telemóvel novo recebe tudo ao entrar, e o que lá se faz volta ao primeiro", async () => {
  const c = await conta("Ana Dois"), um = await abre(c, jogos); assert.equal(await sinc(um.p), true);
  assert.deepEqual(await um.p.evaluate(() => Sala.games.filter(g => g.ready && !g.esquece).map(g => g.id).sort()), ["bolide", "divida", "fuga", "onda", "rali"], "só estes leem sempre do armazenamento ao abrir; os outros precisam de esquece()");
  const novo = await abre(null); assert.match(await novo.p.getAttribute("#m-vitrina", "aria-label"), /, 0 de/);
  await novo.p.evaluate(() => Sala.online.showLogin()); await novo.p.fill("#ol-user", c.alcunha); await novo.p.fill("#ol-pass", c.senha); await novo.p.click("#modal-foot .primary");
  await novo.p.waitForFunction(() => Sala.store.get("rank", {})["minas:easy"]); assert.equal(await novo.p.evaluate(() => Sala.modal.isOpen), false, "num aparelho vazio não se pergunta nada");
  assert.deepEqual((await ve(novo.p, "stats")).minas.easy.played, 3); assert.deepEqual(await ve(novo.p, "rali:passagem:lua"), { log: "abc" }); const ra = await ve(novo.p, "rali"); assert.deepEqual([ra.trocos.lua.medalha, ra.escala, ra.opc], ["Ouro", undefined, undefined]);
  assert.deepEqual(await ve(novo.p, "bolide"), jogos.bolide, "o campeonato continua no outro aparelho"); assert.equal(await ve(novo.p, "bolide:sala"), null); assert.equal((await ve(um.p, "bolide:sala")).codigo, "ABC2345");
  assert.equal((await ve(novo.p, "nata")).all, 5000); assert.doesNotMatch(await novo.p.getAttribute("#m-vitrina", "aria-label"), /, 0 de/, "a vitrina já tem peças");
  /* Cada um faz a sua partida sem saber do outro. */
  await sinc(novo.p); for (const [q, n] of [[um, 1], [novo, 2]]) await q.p.evaluate(n => { for (let i = 0; i < n; i++) { Sala.stats.record("minas", "easy", { won: true, time: 30 }); Sala.ranking.add("minas", "easy", { name: "Ana", score: 100 * n + i, time: 30 }); } }, n);
  for (const q of [um, novo, um]) assert.equal(await sinc(q.p), true);
  for (const q of [um, novo]) { assert.deepEqual([(await ve(q.p, "stats")).minas.easy.played, (await ve(q.p, "stats")).minas.easy.won, (await ve(q.p, "rank"))["minas:easy"].length], [6, 5, 4]); }
  const v = (await pede("GET", "progresso", null, c.sessao)).d.v; for (const q of [um, novo, um, novo]) await sinc(q.p); assert.equal((await pede("GET", "progresso", null, c.sessao)).d.v, v, "sem novidades, não se escreve nada");
  assert.equal((await ve(um.p, "rali")).escala, .6); assert.deepEqual([...um.erros, ...novo.erros], []); await um.c.close(); await novo.c.close();
});

test("a resposta de um envio perde-se: nada conta duas vezes", async () => {
  const c = await conta("Ana Perde"), q = await abre(c, jogos); await sinc(q.p); let corta = true;
  await q.p.route("**/api/progresso", async r => { if (corta && r.request().method() === "PUT") { corta = false; await r.fetch(); await r.abort(); } else await r.continue(); });
  const mais = () => q.p.evaluate(() => Sala.stats.record("minas", "easy", { won: true, time: 30 })); await mais(); assert.equal(await sinc(q.p), false); await mais(); assert.equal(await sinc(q.p), true);
  assert.equal((await ve(q.p, "stats")).minas.easy.played, 5); const r = await abre(c); await sinc(r.p); assert.equal((await ve(r.p, "stats")).minas.easy.played, 5); await q.c.close(); await r.c.close();
});

test("a meio de um jogo nada muda por baixo; no menu, os jogos leem o que chegou", async () => {
  const c = await conta("Ana Meio"), a = await abre(c, jogos), b = await abre(c); await sinc(a.p); await sinc(b.p);
  await a.p.evaluate(() => Sala.go("dobra")); await a.p.waitForFunction(() => Sala.store.get("dobra", null)); await a.p.evaluate(() => Sala.go("")); await a.p.waitForFunction(() => Sala.noMenu());
  await sinc(a.p); const peca = (await ve(a.p, "dobra")).seed;
  await b.p.evaluate(() => Sala.go("cobra")); await b.p.waitForFunction(() => !Sala.noMenu());
  assert.equal(await sinc(b.p), false); assert.equal(await ve(b.p, "dobra"), null);
  await b.p.evaluate(() => { Sala.go(""); }); await b.p.waitForFunction(() => Sala.noMenu()); await b.p.waitForFunction(() => Sala.store.get("dobra", null), null, { timeout: 15000 });
  await b.p.evaluate(() => Sala.go("dobra")); await b.p.waitForFunction(() => !Sala.noMenu()); await b.p.evaluate(() => { Sala.go(""); }); await b.p.waitForFunction(() => Sala.noMenu()); assert.equal((await ve(b.p, "dobra")).seed, peca, "abriu o jogo do outro aparelho e não o estragou");
  assert.deepEqual([...a.erros, ...b.erros], []); await a.c.close(); await b.c.close();
});

test("entrar com outra conta: pergunta, e dá para ficar só com o da conta e voltar atrás", async () => {
  const a = await conta("Ana Troca"), b = await conta("Bento Troca"), q = await abre(a, jogos); await sinc(q.p);
  const outro = await abre(b, { stats: { soli: { d3: st(1, 1), "*": st(1, 1) } } }); await sinc(outro.p); await outro.c.close();
  const entra = async c => { await q.p.evaluate(() => { Sala.modal.close(true); Sala.online.showLogin(); }); await q.p.fill("#ol-user", c.alcunha); await q.p.fill("#ol-pass", c.senha); await q.p.click("#modal-foot .primary"); };
  await entra(b); await q.p.locator("#modal-title", { hasText: "Este progresso é teu?" }).waitFor(); assert.equal((await ve(q.p, "stats")).soli, undefined, "antes de responder, nada se junta");
  assert.match(await q.p.locator("#modal-body").innerText(), /também tem os dela/, "as duas contas vão na mesma versão, e a app viu o que está na nova");
  await q.p.locator("#modal-foot button", { hasText: "Só o da conta" }).click(); await q.p.waitForFunction(() => (Sala.store.get("stats", {}).soli || {}).d3); assert.equal((await ve(q.p, "stats")).minas, undefined); assert.equal(await ve(q.p, "rali"), null);
  const deB = await q.p.evaluate(async () => Object.keys((await Sala.backup.decode((await Sala.online.api("GET", "progresso", null, Sala.online.sessao())).data.dados)).data.d)); assert.ok(!deB.includes("sde:rali"), "a conta do Bento não ficou com o da Ana");
  /* A Ana volta a entrar: aqui o progresso é o do Bento, por isso pergunta outra vez; e o dela veio inteiro. */
  await entra(a); await q.p.locator("#modal-title", { hasText: "Este progresso é teu?" }).waitFor(); await q.p.locator("#modal-foot button", { hasText: "Só o da conta" }).click(); await q.p.waitForFunction(() => (Sala.store.get("stats", {}).minas || {}).easy); assert.equal((await ve(q.p, "stats")).soli, undefined);
  assert.deepEqual(q.erros, []); await q.c.close();
});

test("desligar apaga a cópia e nenhum aparelho a volta a enviar; importar um código junta-se à conta", async () => {
  const c = await conta("Ana Desliga"), a = await abre(c, jogos), b = await abre(c); await sinc(a.p); await sinc(b.p);
  await a.p.evaluate(() => Sala.showSettings()); await a.p.locator("button", { hasText: "Deixar de guardar" }).click(); await a.p.locator("#modal-foot .primary", { hasText: "Deixar de guardar" }).click(); await a.p.waitForFunction(() => JSON.parse(localStorage.getItem("sde-conta")).desligado);
  await sinc(b.p); await sinc(a.p); assert.equal((await pede("GET", "progresso", null, c.sessao)).d.desligado, true); assert.equal((await ve(b.p, "stats")).minas.easy.played, 3, "o progresso de cada aparelho fica");
  await a.p.evaluate(() => Sala.showSettings()); await a.p.locator("button", { hasText: "Guardar na conta" }).click(); await a.p.waitForFunction(() => JSON.parse(localStorage.getItem("sde-conta")).em); assert.ok((await pede("GET", "progresso", null, c.sessao)).d.dados);
  /* Um código antigo, feito antes de mais partidas: não faz a conta andar para trás. */
  await sinc(b.p); const cod = await b.p.evaluate(() => Sala.backup.encode()); await b.p.evaluate(() => Sala.stats.record("minas", "easy", { won: true, time: 9 })); await sinc(b.p);
  await b.p.evaluate(cod => Sala.backup.showImport(cod), cod); await b.p.waitForFunction(() => /Código válido/.test(document.querySelector(".bk-sum").textContent)); await Promise.all([b.p.waitForNavigation(), b.p.locator("#modal-foot .primary").click()]);
  await b.p.waitForFunction(() => window.Sala && Sala.progresso); assert.equal((await ve(b.p, "stats")).minas.easy.played, 3); await b.p.waitForFunction(() => Sala.store.get("stats", {}).minas.easy.played === 4, null, { timeout: 15000 });
  assert.equal(await sinc(b.p), true); assert.equal((await ve(b.p, "stats")).minas.easy.played, 4); assert.deepEqual([...a.erros, ...b.erros], []); await a.c.close(); await b.c.close();
});

test("um aparelho sem espaço fica como estava, em vez de contar a dobrar", async () => {
  const c = await conta("Ana Cheia"), a = await abre(c, jogos), b = await abre(c, { stats: { soli: { d3: st(1, 1) } } }); await sinc(a.p);
  await b.p.evaluate(() => { const s = Storage.prototype.setItem; window.solta = () => { Storage.prototype.setItem = s; }; Storage.prototype.setItem = function (k, v) { if (k.startsWith("sde:rali")) throw new Error("cheio"); return s.call(this, k, v); }; });
  for (let i = 0; i < 3; i++) assert.equal(await sinc(b.p), false); assert.deepEqual(Object.keys(await ve(b.p, "stats")), ["soli"]);
  await b.p.evaluate(() => window.solta()); assert.equal(await sinc(b.p), true); assert.equal((await ve(b.p, "stats")).minas.easy.played, 3); await a.c.close(); await b.c.close();
});
