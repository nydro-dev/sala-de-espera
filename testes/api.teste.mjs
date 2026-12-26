/* O servidor do ranking, com a base local do wrangler (nunca a que está no ar). */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const PORTA = 8799, URL0 = "http://127.0.0.1:" + PORTA, dir = fs.mkdtempSync(path.join(os.tmpdir(), "sala-api-")), estado = path.join(dir, "estado"), site = path.join(dir, "site");
const W = path.resolve("node_modules/wrangler/bin/wrangler.js"), env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const CHAVE = "chave-de-teste-" + crypto.randomUUID();
let proc;
before(async () => {
  fs.mkdirSync(site); fs.copyFileSync("index.html", path.join(site, "index.html"));
  for (const f of ["server/visitas.sql", "server/online.sql", "server/moderacao.sql"]) execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--file", f, "--yes"], { env, stdio: "pipe" });
  proc = spawn(process.execPath, [W, "pages", "dev", site, "--port", String(PORTA), "--ip", "127.0.0.1", "--inspector-port", String(PORTA + 1000), "--persist-to", estado, "--binding", "MODERACAO_CHAVE=" + CHAVE], { env, stdio: "pipe" }); let log = ""; proc.stdout.on("data", d => log += d); proc.stderr.on("data", d => log += d);
  for (let i = 0; ; i++) { try { if ((await fetch(URL0 + "/api/ranking?jogo=sudoku&modo=easy")).ok) break; } catch (e) {} if (i > 90) throw new Error("O servidor não arrancou:\n" + log.slice(-1500)); await new Promise(r => setTimeout(r, 1000)); }
}, { timeout: 180000 });
after(async () => { if (proc.pid) { if (process.platform === "win32") try { execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" }); } catch (e) {} else proc.kill("SIGTERM"); } await new Promise(r => setTimeout(r, 1500)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (e) {} });
const pede = async (m, c, corpo, sessao, ip) => { const r = await fetch(URL0 + "/api/" + c, { method: m, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao ? { Authorization: "Bearer " + sessao } : {}), ...(ip ? { "CF-Connecting-IP": ip } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined }), t = await r.text(); return { s: r.status, d: t && r.headers.get("content-type")?.includes("json") ? JSON.parse(t) : null }; };

test("conta: criar, entrar, recuperar e apagar", async () => {
  const s1 = crypto.randomUUID(), s2 = crypto.randomUUID();
  assert.equal((await pede("POST", "conta", { alcunha: "Teste Um", senha: s1 })).s, 400, "sem confirmar a idade");
  const a = await pede("POST", "conta", { alcunha: "Teste Um", senha: s1, idade: true }); assert.equal(a.s, 201, JSON.stringify(a.d));
  assert.equal((await pede("POST", "conta", { alcunha: "teste um", senha: s1, idade: true })).s, 409);
  assert.equal((await pede("POST", "sessao", { alcunha: "Teste Um", senha: s2 })).s, 401);
  assert.equal((await pede("POST", "sessao", { alcunha: "Teste Um", senha: s1 })).s, 201);
  const r = await pede("POST", "recuperar", { alcunha: "Teste Um", reserva: a.d.reserva, nova: s2 }); assert.equal(r.s, 201);
  assert.equal((await pede("GET", "conta", null, a.d.sessao)).s, 401, "as sessões antigas terminam");
  assert.equal((await pede("DELETE", "conta", { senha: s1 }, r.d.sessao)).s, 401);
  assert.equal((await pede("DELETE", "conta", { senha: s2 }, r.d.sessao)).s, 204);
  assert.equal((await pede("GET", "conta", null, r.d.sessao)).s, 401);
});

/* As salas de corridas (corridas/) conhecem as pessoas pelo número da conta e podem durar 12 horas: se ele se repetisse, quem chegasse depois ficava com o lugar de quem apagou a sua. */
test("o número de uma conta apagada não passa para a seguinte", async () => {
  const cria = async alcunha => { const senha = crypto.randomUUID(), { s, d } = await pede("POST", "conta", { alcunha, senha, idade: true }); assert.equal(s, 201, JSON.stringify(d)); return { senha, sessao: d.sessao, n: (await pede("GET", "amigos", null, d.sessao)).d.eu.id }; };
  const a = await cria("Número Um"); assert.equal((await pede("DELETE", "conta", { senha: a.senha }, a.sessao)).s, 204); const b = await cria("Número Dois"); assert.ok(b.n > a.n, "apagada a " + a.n + ", a seguinte ficou com o " + b.n);
  const l = await Promise.all(Array.from({ length: 4 }, () => pede("POST", "conta", { alcunha: "Número Três", senha: crypto.randomUUID(), idade: true }))); assert.deepEqual(l.map(r => r.s).sort(), [201, 409, 409, 409], "a mesma alcunha pedida quatro vezes ao mesmo tempo");
});

test("entrar: o limite de tentativas conta também os pedidos ao mesmo tempo, e só para quem os fez", async () => {
  const senha = crypto.randomUUID(), a = await pede("POST", "conta", { alcunha: "Teste Limite", senha, idade: true }); assert.equal(a.s, 201);
  const tenta = (s, ip) => pede("POST", "sessao", { alcunha: "Teste Limite", senha: s }, null, ip).then(r => r.s), conta = l => l.filter(s => s === 401).length;
  for (let i = 0; i < 12; i++) assert.equal(await tenta(senha, "192.0.2.1"), 201, "entrar bem não gasta tentativas");
  const l = await Promise.all(Array.from({ length: 30 }, (_, i) => tenta("errada-" + i, "192.0.2.1")));
  assert.equal(conta(l), 10); assert.equal(l.filter(s => s === 429).length, 20);
  assert.equal(await tenta(senha, "192.0.2.1"), 429); assert.equal(await tenta(senha, "198.51.100.7"), 201, "noutra ligação, a conta continua aberta");
  assert.equal((await pede("POST", "recuperar", { alcunha: "Teste Limite", reserva: a.d.reserva, nova: crypto.randomUUID() }, null, "192.0.2.1")).s, 429, "o código de reserva partilha o limite");
  /* A mesma rede IPv6 conta como uma só origem, escrita de qualquer maneira. */
  const v6 = await Promise.all(Array.from({ length: 14 }, (_, i) => tenta("errada-" + i, i % 2 ? "2001:db8:1:2::" + (i + 1) : "2001:0db8:0001:0002:0:0:0:" + (i + 1)))); assert.equal(conta(v6), 10);
  let n = 20; for (let k = 1; k < 9; k++) n += conta(await Promise.all(Array.from({ length: 10 }, (_, i) => tenta("errada-" + i, "203.0.113." + k)))); assert.equal(n, 50, "teto por alcunha");
});

test("resultado: o servidor repete as jogadas e só aceita o desafio uma vez", async () => {
  await import(new URL("../server/lib/validar.js", import.meta.url));
  const L = globalThis.SalaLogica.palavras, G = globalThis, SOLS = { 4: L.words(G.SALA_SOLUCOES_4), 5: L.words(G.SALA_SOLUCOES), 6: L.words(G.SALA_SOLUCOES_6), 7: L.words(G.SALA_SOLUCOES_7) };
  const dia = new Date().toISOString().slice(0, 10), certa = L.dailyWord(dia, SOLS), { d } = await pede("POST", "conta", { alcunha: "Teste Dois", senha: crypto.randomUUID(), idade: true });
  const b = { jogo: "palavras", modo: "dia", dia, tempo: 30 };
  assert.equal((await pede("POST", "resultado", { ...b, guesses: [certa] })).s, 401);
  assert.equal((await pede("POST", "resultado", { ...b, guesses: ["zzzzz"] }, d.sessao)).s, 422);
  const r = await pede("POST", "resultado", { ...b, guesses: [certa] }, d.sessao); assert.equal(r.s, 201, JSON.stringify(r.d)); assert.equal(r.d.pontos, L.POINTS[0]); assert.equal(r.d.pos, 1);
  assert.equal((await pede("POST", "resultado", { ...b, guesses: [certa] }, d.sessao)).s, 409);
  const k = await pede("GET", "ranking?jogo=palavras&modo=dia&dia=" + dia, null, d.sessao); assert.equal(k.d.lista[0].alcunha, "Teste Dois"); assert.equal(k.d.lista[0].eu, true);
});

test("Bólide: o servidor repete a volta, fica com a melhor de cada conta e não aceita a mesma duas vezes", async () => {
  await import(new URL("../server/lib/validar.js", import.meta.url)); const B = globalThis.SalaLogica.bolide;
  const volta = (arte, modo = "barlavento", outro) => { B.usa(modo); const c = B.lancado(), log = []; let e = null; while (!c.ms) { const m = e && outro && outro(log.length) || B.piloto(c, arte), k = B.codigo(m); B.passo(c, m); if (e) log.push(k); else if (c.voltas) e = B.estado(c); } return { jogo: "bolide", modo, tempo: Math.round(c.ms / 1000), ms: c.ms, e, log: B.escreve(log) }; };
  const conta = async n => (await pede("POST", "conta", { alcunha: n, senha: crypto.randomUUID(), idade: true })).d.sessao, um = await conta("Piloto Um"), dois = await conta("Piloto Dois"), lenta = volta(.8), media = volta(.88), rapida = volta(.93), manda = (v, s) => pede("POST", "resultado", v, s);
  assert.equal((await manda({ ...lenta, ms: lenta.ms - 5000 }, um)).s, 422); assert.equal((await manda({ ...lenta, log: lenta.log.slice(0, 6000) }, um)).s, 422); assert.equal((await pede("GET", "ranking?jogo=bolide&modo=barlavento")).d.total, 0);
  let r = await manda(media, um); assert.equal(r.s, 201, JSON.stringify(r.d)); assert.deepEqual([r.d.pontos, r.d.pos, r.d.total], [600000 - media.ms, 1, 1]); r = await manda(media, um); assert.equal(r.s, 409); assert.match(r.d.erro, /Esta volta/);
  r = await manda(rapida, dois); assert.deepEqual([r.s, r.d.pos, r.d.total], [201, 1, 2]); r = await manda(lenta, dois); assert.equal(r.s, 201);
  r = await manda(volta(.8, "barlavento", k => k === 2000 && B.comando(-.7, 0, 1, true)), dois); assert.equal(r.s, 201, "uma volta em que se voltou à pista a travar também conta: " + JSON.stringify(r.d));
  const k = (await pede("GET", "ranking?jogo=bolide&modo=barlavento", null, um)).d; assert.deepEqual(k.lista.map(x => [x.pos, x.alcunha, x.pontos, x.eu]), [[1, "Piloto Dois", 600000 - rapida.ms, false], [2, "Piloto Um", 600000 - media.ms, true]], "uma volta pior não estraga a melhor");
  /* cada circuito tem o seu ranking, e uma volta só vale no circuito em que foi dada */
  const outra = volta(.9, "linha"); assert.equal((await manda({ ...outra, modo: "barlavento" }, um)).s, 422); assert.equal((await manda({ ...media, modo: "linha" }, um)).s, 422);
  r = await manda(outra, um); assert.deepEqual([r.s, r.d.pontos, r.d.pos, r.d.total], [201, 600000 - outra.ms, 1, 1]); assert.equal((await pede("GET", "ranking?jogo=bolide&modo=linha")).d.total, 1); assert.equal((await pede("GET", "ranking?jogo=bolide&modo=barlavento")).d.total, 2);
});

test("Rali: o servidor repete a passagem, cada troço tem o seu ranking e a mesma não conta duas vezes", async () => {
  await import(new URL("../server/lib/validar.js", import.meta.url)); const B = globalThis.SalaLogica.rali, faz = (arte, modo) => { B.usa(modo); const v = B.daCasa(arte); return { jogo: "rali", modo, tempo: Math.round(v.ms / 1000), ms: v.ms, log: v.log }; };
  const conta = async n => (await pede("POST", "conta", { alcunha: n, senha: crypto.randomUUID(), idade: true })).d.sessao, um = await conta("Navegador Um"), dois = await conta("Navegador 2"), manda = (v, s) => pede("POST", "resultado", v, s), a = faz(.8, "xisto"), b = faz(.86, "xisto"), l = faz(.7, "planalto");
  assert.equal((await manda({ ...a, ms: a.ms - 3000 }, um)).s, 422); assert.equal((await manda({ ...a, modo: "lua" }, um)).s, 422); assert.equal((await manda({ ...a, log: a.log.slice(0, 6000) }, um)).s, 422);
  let r = await manda(a, um); assert.deepEqual([r.s, r.d.pontos, r.d.pos, r.d.total], [201, 600000 - a.ms, 1, 1]); r = await manda(a, um); assert.equal(r.s, 409); assert.match(r.d.erro, /Esta passagem/); r = await manda(b, dois); assert.deepEqual([r.s, r.d.pos, r.d.total], [201, 1, 2]); r = await manda(l, um); assert.deepEqual([r.s, r.d.pos, r.d.total], [201, 1, 1]);
  assert.deepEqual((await pede("GET", "ranking?jogo=rali&modo=xisto", null, um)).d.lista.map(x => [x.pos, x.alcunha, x.eu]), [[1, "Navegador 2", false], [2, "Navegador Um", true]]);
});

test("Onda gigante: o servidor repete a onda, cada uma tem o seu ranking e a mesma não conta duas vezes", async () => {
  await import(new URL("../server/lib/validar.js", import.meta.url)); const B = globalThis.SalaLogica.onda, faz = (arte, modo) => { B.usa(modo); const v = B.daCasa(arte); return { jogo: "onda", modo, tempo: Math.round(v.c.t), pts: v.pts, log: v.log }; };
  const conta = async n => (await pede("POST", "conta", { alcunha: n, senha: crypto.randomUUID(), idade: true })).d.sessao, um = await conta("Surfista Um"), dois = await conta("Surfista 2"), manda = (v, s) => pede("POST", "resultado", v, s), [a, b] = [faz(.6, "cabo"), faz(.9, "cabo")], l = faz(.7, "farol"); assert.ok(b.pts > a.pts);
  assert.equal((await manda({ ...a, pts: a.pts + 500 }, um)).s, 422); assert.equal((await manda({ ...a, modo: "laje" }, um)).s, 422); assert.equal((await manda({ ...a, log: a.log.slice(0, 900) }, um)).s, 422);
  let r = await manda(a, um); assert.deepEqual([r.s, r.d.pontos, r.d.pos, r.d.total], [201, a.pts, 1, 1]); r = await manda(a, um); assert.equal(r.s, 409); assert.match(r.d.erro, /Esta onda/); r = await manda(b, dois); assert.deepEqual([r.s, r.d.pos, r.d.total], [201, 1, 2]); r = await manda(l, um); assert.deepEqual([r.s, r.d.pos, r.d.total], [201, 1, 1]);
  assert.deepEqual((await pede("GET", "ranking?jogo=onda&modo=cabo", null, um)).d.lista.map(x => [x.pos, x.alcunha, x.pontos, x.eu]), [[1, "Surfista 2", b.pts, false], [2, "Surfista Um", a.pts, true]]);
});

test("Fuga do dia: o servidor repete a fuga, tenta-se as vezes que se quiser e fica a melhor", async () => {
  await import(new URL("../server/lib/validar.js", import.meta.url)); const { gravaDia } = await import("./ajuda-fuga.mjs"), dia = HOJE(), conta = async n => (await pede("POST", "conta", { alcunha: n, senha: crypto.randomUUID(), idade: true })).d.sessao, um = await conta("Fugitivo Um"), dois = await conta("Fugitivo Dois");
  const faz = o => { const r = gravaDia(dia, o); assert.equal(r.S.fim, "fugiu"); return { jogo: "fuga", modo: "dia", dia, tempo: Math.round(r.ms / 1000), ms: r.total, log: r.log }; }, boa = faz(), fraca = faz({ semPastel: true }), manda = (v, s) => pede("POST", "resultado", v, s); assert.ok(fraca.ms > boa.ms, "sem o pastel, mais 15 s");
  assert.equal((await manda({ ...boa, ms: boa.ms - 2000 }, um)).s, 422); assert.equal((await manda({ ...boa, log: boa.log.slice(0, 200) }, um)).s, 422); assert.equal((await manda({ ...boa, log: "zz" }, um)).s, 422); assert.equal((await manda({ ...boa, dia: "2026-01-01" }, um)).s, 422); assert.equal((await manda({ ...boa, log: boa.log + "WW" }, um)).s, 422);
  let r = await manda(fraca, um); assert.deepEqual([r.s, r.d.pontos, r.d.pos, r.d.total], [201, 600000 - fraca.ms, 1, 1], JSON.stringify(r.d)); r = await manda(fraca, um); assert.equal(r.s, 409); assert.match(r.d.erro, /Esta fuga/);
  r = await manda(fraca, dois); assert.equal(r.s, 201, "a mesma fuga, noutra conta, vale"); r = await manda(boa, um); assert.deepEqual([r.s, r.d.pos, r.d.total], [201, 1, 2]);
  const lista = async q => (await pede("GET", "ranking?jogo=fuga&modo=dia&dia=" + dia + (q || ""), null, um)).d.lista.map(x => [x.pos, x.alcunha, x.pontos]); assert.deepEqual(await lista(), [[1, "Fugitivo Um", 600000 - boa.ms], [2, "Fugitivo Dois", 600000 - fraca.ms]]); assert.deepEqual(await lista("&amigos=1"), [[1, "Fugitivo Um", 600000 - boa.ms]], "só entre amigos");
});

test("concelho do dia: só aceita tentativas possíveis e calcula os pontos", async () => {
  const L = (await logica()).concelho, dia = HOJE(), certo = L.dailyIndex(dia), maus = [...Array(6)].map((_, k) => (certo + k + 1) % L.N), s = await entra("Teste Mapa"), s2 = await entra("Teste Mapa Dois");
  const b = { jogo: "concelho", modo: "dia", dia, tempo: 40 }, MAL = /não batem certo com o concelho do dia/;
  await recusa("por acabar", { ...b, guesses: maus.slice(0, 3) }, s, POR_ACABAR);
  await recusa("continuar depois de acertar", { ...b, guesses: [certo, maus[0]] }, s, MAL);
  await recusa("repetir um concelho", { ...b, guesses: [maus[0], maus[0], certo] }, s, MAL);
  await recusa("concelho que não existe", { ...b, guesses: [308, certo] }, s, MAL);
  await recusa("sete tentativas", { ...b, guesses: [...maus, certo] }, s, MAL);
  await recusa("outro dia", { ...b, dia: "2020-01-01", guesses: [certo] }, s, /já não é de hoje/);
  await aceita({ ...b, guesses: [maus[0], maus[1], certo] }, s, 600);
  assert.equal((await envia({ ...b, guesses: [certo] }, s)).s, 409);
  await aceita({ ...b, guesses: maus }, s2, 0, false);
  const k = await pede("GET", "ranking?jogo=concelho&modo=dia&dia=" + dia, null, s); assert.deepEqual(k.d.lista.map(x => [x.alcunha, x.pontos]), [["Teste Mapa", 600]]);
});

/* Os quatro jogos em que o servidor repete as jogadas. Cada pedido diz também "pontos: 999999", que o servidor
   tem de ignorar, e as recusas vêm antes do resultado certo, para provar que não deixam nada gravado. */
const HOJE = () => new Date().toISOString().slice(0, 10);
const logica = async () => { await import(new URL("../server/lib/validar.js", import.meta.url)); return globalThis.SalaLogica; };
const entra = async alcunha => { const { s, d } = await pede("POST", "conta", { alcunha, senha: crypto.randomUUID(), idade: true }); assert.equal(s, 201, JSON.stringify(d)); return d.sessao; };
const envia = (corpo, sessao) => pede("POST", "resultado", { pontos: 999999, ganhou: true, ...corpo }, sessao);
const recusa = async (oque, corpo, sessao, motivo) => { const r = await envia(corpo, sessao); assert.equal(r.s, 422, oque + ": " + JSON.stringify(r.d)); assert.match(r.d.erro, motivo, oque); };
const aceita = async (corpo, sessao, pontos, ganhou = true) => { const r = await envia(corpo, sessao); assert.equal(r.s, 201, JSON.stringify(r.d)); assert.equal(r.d.pontos, pontos); assert.equal(r.d.ganhou, ganhou); };
const TEMPO = /tempo deste jogo não é possível/, POR_ACABAR = /não está acabado/, DEPOIS = /\(jogadas depois do fim\)/, JOGADAS = /\(jogadas\)/;

test("sudoku: aceita o tabuleiro resolvido e recusa o que foi mexido", async () => {
  const L = (await logica()).sudoku, { rng, diario } = globalThis.SalaLogica, s = await entra("Teste Sudoku");
  const resolve = t => t.puzzle.flatMap((v, i) => v ? [] : [[i, t.solution[i], 0]]);
  const t = L.generate("beginner", rng("sudoku:0001")), certo = resolve(t), [casa, valor] = certo[0], dada = t.puzzle.findIndex(Boolean), errado = valor % 9 + 1;
  const b = { jogo: "sudoku", modo: "beginner", seed: "0001", k: t.k, puzzle: t.puzzle.join(""), tempo: 120, log: certo };
  await recusa("falta uma casa", { ...b, log: certo.slice(1) }, s, /\(por resolver\)/);
  await recusa("uma casa errada no fim", { ...b, log: [...certo, [casa, errado, 0]] }, s, /\(por resolver\)/);
  await recusa("escrever numa casa dada", { ...b, log: [[dada, t.solution[dada], 0], ...certo] }, s, JOGADAS);
  await recusa("pista com o número errado", { ...b, log: [[casa, errado, 1], ...certo] }, s, JOGADAS);
  await recusa("casa dada trocada", { ...b, puzzle: t.puzzle.map((v, i) => i === dada ? v % 9 + 1 : v).join("") }, s, /\(tabuleiro\)/);
  await recusa("tabuleiro já preenchido", { ...b, puzzle: t.solution.join(""), log: [] }, s, /\(dificuldade\)/);
  await recusa("tabuleiro de outra semente", { ...b, seed: "0002" }, s, /\(tabuleiro\)/);
  await recusa("fácil a fazer-se de difícil", { ...b, modo: "hard" }, s, /\(dificuldade\)/);
  await recusa("depressa demais", { ...b, tempo: 19 }, s, TEMPO);
  /* 500 de base − 50 (2 minutos) − 25 (um erro) − 50 (uma pista) */
  await aceita({ ...b, log: [[casa, errado, 0], [casa, valor, 1], ...certo.slice(1)] }, s, 375);
  assert.equal((await envia(b, s)).s, 409, "o mesmo tabuleiro só conta uma vez");

  const dia = HOJE(), d = L.generate("medium", diario("sudoku", dia)), bd = { jogo: "sudoku", modo: "dia", dia, k: d.k, puzzle: d.puzzle.join(""), tempo: 600, log: resolve(d) };
  await recusa("desafio de outro dia", { ...bd, dia: "2020-01-01" }, s, /já não é de hoje/);
  await recusa("desafio por resolver", { ...bd, log: bd.log.slice(1) }, s, /\(por resolver\)/);
  await aceita(bd, s, 1500);
});

test("minas: aceita o campo limpo e recusa o que foi mexido", async () => {
  const L = (await logica()).minas, s = await entra("Teste Minas"), s2 = await entra("Teste Minas Dois");
  const first = 27, mine = L.plantar("beginner", "0001", first), mina = mine.indexOf(1), segura = i => !mine[i] && i !== first;
  /* Abre a primeira casa, põe uma bandeira numa mina e abre as outras; as que já se abriram sozinhas não contam. */
  const seguras = [...mine.keys()].filter(segura), num = L.numeros(8, 8, mine), open = Array(64).fill(0), abertas = [];
  for (const i of [first, ...seguras]) if (!open[i]) { abertas.push([i, 0]); L.abrir(8, 8, { open, num }, i); }
  const certo = [abertas[0], [mina, 1], ...abertas.slice(1)], b = { jogo: "minas", modo: "beginner", seed: "0001", first, tempo: 15, log: certo };
  await recusa("falta abrir uma casa", { ...b, log: certo.slice(0, -1) }, s, POR_ACABAR);
  await recusa("pisar uma mina", { ...b, log: [[first, 0], [mina, 0]] }, s, POR_ACABAR);
  await recusa("continuar depois de pisar uma mina", { ...b, log: [[first, 0], [mina, 0], ...certo.slice(1)] }, s, DEPOIS);
  await recusa("continuar depois de ganhar", { ...b, log: [...certo, [mina, 1]] }, s, DEPOIS);
  await recusa("começar noutra casa", { ...b, log: [...seguras.map(i => [i, 0]), [first, 0]] }, s, /\(primeira casa\)/);
  await recusa("casa fora do tabuleiro", { ...b, log: [[first, 0], [64, 0]] }, s, JOGADAS);
  await recusa("depressa demais", { ...b, tempo: 0 }, s, TEMPO);
  await aceita(b, s, 375); /* 250 × 1,5: metade do tempo de referência */
  assert.equal((await envia({ ...b, tempo: 5 }, s)).s, 409, "o mesmo tabuleiro só conta uma vez");

  const dia = HOJE(), D = L.diario(dia), aberto = D.open.slice(), log = [];
  D.mine.forEach((m, i) => { if (!m && !aberto[i]) { log.push([i, 0]); L.abrir(D.w, D.h, { open: aberto, num: D.num }, i); } });
  const bd = { jogo: "minas", modo: "dia", dia, tempo: 240, log };
  await recusa("desafio por acabar", { ...bd, log: log.slice(0, -1) }, s, POR_ACABAR);
  await aceita(bd, s, 2000);
  await aceita({ ...bd, log: [[D.mine.indexOf(1), 0]] }, s2, 0, false);
  assert.equal((await envia(bd, s2)).s, 409, "quem pisou uma mina no desafio não pode tentar outra vez");
});

/* Joga o Solitário sem pensar: fundações, cartas por virar, cartas do baralho. A semente 0019 ganha-se assim. */
function jogaSolitario(X, S) {
  const log = [], T = { w: "waste", t: "tab", f: "found" };
  const faz = (o, i, k, d, j) => X.mover(S, { type: T[o], i, k }, { type: T[d], i: j }) && log.push([o, i, k, d, j]);
  const passo = () => {
    const w = S.waste.length > 0;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) if (S.tab[i].length && faz("t", i, S.tab[i].length - 1, "f", j)) return true;
    for (let i = 0; i < 7; i++) { const k = S.tab[i].findIndex(c => c.up); for (let j = 0; j < 7; j++) if (k > 0 && faz("t", i, k, "t", j)) return true; }
    for (let j = 0; j < 4; j++) if (w && faz("w", 0, 0, "f", j)) return true;
    for (let j = 0; j < 7; j++) if (w && faz("w", 0, 0, "t", j)) return true;
    return false;
  };
  for (let n = 0; n < 500 && !X.ganhou(S); n++) if (!passo()) { X.virar(S); log.push("d"); }
  assert.ok(X.ganhou(S), "o jogo de teste do Solitário tem de acabar ganho");
  return log;
}

test("solitário: aceita o jogo ganho e recusa o que foi mexido", async () => {
  const L = await logica(), s = await entra("Teste Soli"), certo = jogaSolitario(L.solitario, L.solitario.fresh(L.rng("soli:0019")));
  /* Uma carta ainda virada para baixo que caberia noutra coluna: só se recusa por estar tapada. */
  const S = L.solitario.fresh(L.rng("soli:0019")), [tapada, destino] = S.tab.flatMap((col, i) => col.flatMap((c, k) => c.up ? [] : S.tab.map((_, j) => [[i, k], j]))).find(([[i, k], j]) => i !== j && L.solitario.canTab(S, S.tab[i][k].c, j));
  const b = { jogo: "soli", modo: "d3", seed: "0019", tempo: 450, log: certo };
  await recusa("falta a última carta", { ...b, log: certo.slice(0, -1) }, s, POR_ACABAR);
  await recusa("mexer numa carta virada para baixo", { ...b, log: [["t", ...tapada, "t", destino]] }, s, /\(jogada ilegal\)/);
  await recusa("usar uma carta que não está virada", { ...b, log: [["w", 0, 0, "f", 0]] }, s, /\(jogada ilegal\)/);
  await recusa("as jogadas de outro baralho", { ...b, seed: "001l" }, s, /\(jogada ilegal\)/);
  await recusa("desfazer sem jogadas", { ...b, log: ["u", ...certo] }, s, /\(desfazer\)/);
  await recusa("continuar depois de ganhar", { ...b, log: [...certo, "u"] }, s, DEPOIS);
  await recusa("depressa demais", { ...b, tempo: 39 }, s, TEMPO);
  await aceita(b, s, 1180); /* 680 das jogadas + 500 de bónus (metade dos 15 minutos) */
  assert.equal((await envia({ ...b, tempo: 60 }, s)).s, 409, "o mesmo baralho só conta uma vez");

  const bd = { jogo: "soli", modo: "dia", dia: HOJE(), tempo: 60 };
  await recusa("desafio sem jogadas", { ...bd, log: [] }, s, POR_ACABAR);
  await aceita({ ...bd, log: ["d"] }, s, 0, false); /* no desafio dá para desistir e ficar com os pontos feitos */
});

test("dobra: aceita o jogo até ao fim e recusa o que foi mexido", async () => {
  const L = (await logica()).dobra, s = await entra("Teste Dobra"), corre = log => L.repetir({ diff: "s3", seed: "0001", log });
  /* Desfaz a primeira jogada e depois joga sempre para o primeiro lado que mexe, até não haver mais jogadas. */
  const lado = log => [..."ldru"].find(c => corre(log + c).ok), primeira = lado("");
  let certo = primeira + "z"; while (!corre(certo).over && certo.length < 500) certo += lado(certo);
  const preso = [..."ldru"].find(c => corre(c).erro), b = { jogo: "dobra", modo: "s3", seed: "0001", tempo: 60, log: certo };
  await recusa("jogo a meio", { ...b, log: certo.slice(0, -1) }, s, POR_ACABAR);
  await recusa("continuar depois do fim", { ...b, log: certo + "l" }, s, DEPOIS);
  await recusa("desfazer o fim", { ...b, log: certo + "z" }, s, DEPOIS);
  await recusa("jogada que não mexe nada", { ...b, log: preso + certo }, s, /\(jogada sem efeito\)/);
  await recusa("desfazer sem jogadas", { ...b, log: "z" + certo }, s, /\(desfazer\)/);
  await recusa("desfazer pela quarta vez", { ...b, log: (primeira + "z").repeat(3) + certo }, s, /\(desfazer\)/);
  await recusa("jogada inventada", { ...b, log: certo + "x" }, s, JOGADAS);
  await recusa("semente inventada", { ...b, seed: "zzzz" }, s, /versão antiga/);
  await aceita(b, s, 244);
  assert.equal((await envia(b, s)).s, 409, "o mesmo tabuleiro só conta uma vez");
});

test("visitas e pedidos errados", async () => {
  assert.equal((await pede("POST", "visita", { r: "novo", o: "direto" })).s, 204); assert.equal((await pede("POST", "visita", { r: "x" })).s, 400);
  assert.equal((await pede("GET", "ranking?jogo=x&modo=y")).s, 400); assert.equal((await pede("GET", "resultado")).s, 405);
  for (const j of ["constructor", "__proto__", "toString"]) assert.equal((await pede("GET", "ranking?modo=x&jogo=" + j)).s, 400, j);
  assert.equal((await pede("POST", "visita", { r: "novo", lixo: "x".repeat(300) })).s, 400);
  const r = await pede("POST", "sessao", { alcunha: { toString: 1, valueOf: 1 }, senha: "x" }); assert.equal(r.s, 500); assert.match(r.d.erro, /Tenta outra vez/, "um erro inesperado também chega em JSON");
});

test("alcunhas novas: letras latinas, à vista e que se possam denunciar", async () => {
  const cria = alcunha => pede("POST", "conta", { alcunha, senha: crypto.randomUUID(), idade: true });
  for (const a of ["\u3164\u3164", "\uffa0\uffa0", "Р\u0443и", "\uff21dmin", "..", "-_-", "a.", "Zé ²"]) assert.equal((await cria(a)).s, 400, JSON.stringify(a));
  const c = await cria("D'Árç Ñö-9"); assert.equal(c.s, 201); assert.equal((await pede("PATCH", "conta", { alcunha: "..." }, c.d.sessao)).s, 400);
});

test("contas novas: vinte por hora de cada origem, e as outras não dão por isso", async () => {
  const cria = (i, ip) => pede("POST", "conta", { alcunha: "Muitas " + i, senha: crypto.randomUUID(), idade: true }, null, ip).then(r => r.s);
  const l = []; for (let k = 0; k < 24; k += 6) l.push(...await Promise.all(Array.from({ length: 6 }, (_, i) => cria(k + i, "192.0.2.77"))));
  assert.equal(l.filter(s => s === 201).length, 20); assert.equal(l.filter(s => s === 429).length, 4); assert.equal(await cria("outra", "198.51.100.78"), 201);
});

test("moderação: dez chaves erradas por hora de cada origem; entrar bem não gasta", async () => {
  const tenta = (k, ip) => pede("GET", "moderar", null, k, ip).then(r => r.s);
  for (let i = 0; i < 12; i++) assert.equal(await tenta(CHAVE, "192.0.2.90"), 200);
  const l = await Promise.all(Array.from({ length: 15 }, (_, i) => tenta("errada-" + i, "192.0.2.90"))); assert.equal(l.filter(s => s === 401).length, 10); assert.equal(l.filter(s => s === 429).length, 5);
  assert.equal(await tenta(CHAVE, "192.0.2.90"), 429); assert.equal(await tenta(CHAVE, "198.51.100.91"), 200, "noutra ligação continua a abrir");
});

/* Conta nova com um resultado na palavra do dia (o ranking que os testes da moderação leem). */
async function jogador(alcunha) {
  await import(new URL("../server/lib/validar.js", import.meta.url));
  const L = globalThis.SalaLogica.palavras, G = globalThis, dia = new Date().toISOString().slice(0, 10), senha = crypto.randomUUID();
  const certa = L.dailyWord(dia, { 4: L.words(G.SALA_SOLUCOES_4), 5: L.words(G.SALA_SOLUCOES), 6: L.words(G.SALA_SOLUCOES_6), 7: L.words(G.SALA_SOLUCOES_7) });
  const c = await pede("POST", "conta", { alcunha, senha, idade: true }); assert.equal(c.s, 201, JSON.stringify(c.d));
  assert.equal((await pede("POST", "resultado", { jogo: "palavras", modo: "dia", dia, tempo: 40, guesses: [certa] }, c.d.sessao)).s, 201);
  return { sessao: c.d.sessao, senha };
}
const rank = async s => (await pede("GET", "ranking?jogo=palavras&modo=dia", null, s)).d;
const modera = (acao, alcunha) => pede("POST", "moderar", { acao, alcunha }, CHAVE);
const fila = async () => (await pede("GET", "moderar", null, CHAVE)).d;

test("moderar: só com a chave certa", async () => {
  for (const k of [null, "errada", CHAVE + "x"]) {
    assert.equal((await pede("GET", "moderar", null, k)).s, 401);
    assert.equal((await pede("POST", "moderar", { acao: "ocultar", alcunha: "Teste Dois" }, k)).s, 401);
  }
  assert.equal((await modera("inventada", "Teste Dois")).s, 400); assert.equal((await modera("ocultar", "Não Existe")).s, 404); assert.equal((await modera("ocultar", "")).s, 400);
});

test("denunciar e ocultar: a alcunha some, os resultados ficam e dá para escolher outra", async () => {
  const mau = await jogador("Feio Nome"), a = await jogador("Queixa Um"), b = await jogador("Queixa Dois");
  assert.equal((await pede("POST", "denuncia", { alcunha: "Feio Nome" })).s, 401, "sem sessão");
  assert.equal((await pede("POST", "denuncia", { alcunha: "Queixa Um" }, a.sessao)).s, 400, "a própria");
  assert.equal((await pede("POST", "denuncia", { alcunha: "Ninguém" }, a.sessao)).s, 404);
  assert.equal((await pede("POST", "denuncia", { alcunha: "Feio Nome" }, a.sessao)).s, 201);
  assert.equal((await pede("POST", "denuncia", { alcunha: "feio.nome" }, a.sessao)).d.repetida, true);
  assert.equal((await pede("POST", "denuncia", { alcunha: "Feio Nome" }, b.sessao)).s, 201);
  const d = (await fila()).denunciadas.find(x => x.alcunha === "Feio Nome"); assert.equal(d.n, 2);
  assert.ok((await rank()).lista.some(x => x.alcunha === "Feio Nome"), "uma denúncia não esconde nada sozinha");

  assert.equal((await modera("ocultar", "Feio Nome")).s, 200);
  let r = await rank(mau.sessao), eu = r.lista.find(x => x.eu);
  assert.equal(eu.alcunha, "Alcunha oculta"); assert.equal(eu.oculta, true); assert.equal(r.oculta, true);
  assert.ok(!JSON.stringify(await rank()).includes("Feio Nome"));
  let f = await fila(); assert.ok(!f.denunciadas.some(x => x.alcunha === "Feio Nome")); assert.ok(f.ocultas.some(x => x.alcunha === "Feio Nome" && x.conta));
  assert.equal((await pede("PATCH", "conta", { alcunha: "FEIO-NOME" }, mau.sessao)).s, 400, "a mesma escrita de outra forma");
  assert.equal((await pede("PATCH", "conta", { alcunha: "Nome Bonito" }, mau.sessao)).s, 200);
  r = await rank(mau.sessao); eu = r.lista.find(x => x.eu); assert.equal(eu.alcunha, "Nome Bonito"); assert.equal(r.oculta, false);
  assert.equal((await pede("POST", "conta", { alcunha: "Feio Nome", senha: crypto.randomUUID(), idade: true })).s, 400, "não volta a ser usada");
  assert.equal((await modera("repor", "Feio Nome")).s, 200); assert.equal((await modera("repor", "Feio Nome")).s, 404);
});

test("ignorar denúncias e repor uma alcunha oculta", async () => {
  await jogador("Gente Boa"); const a = await jogador("Queixinhas");
  await pede("POST", "denuncia", { alcunha: "Gente Boa" }, a.sessao);
  assert.equal((await modera("ignorar", "Gente Boa")).s, 200);
  assert.ok(!(await fila()).denunciadas.some(x => x.alcunha === "Gente Boa")); assert.ok((await rank()).lista.some(x => x.alcunha === "Gente Boa"));
  await modera("ocultar", "Gente Boa"); assert.ok(!(await rank()).lista.some(x => x.alcunha === "Gente Boa"));
  await modera("repor", "Gente Boa"); assert.ok((await rank()).lista.some(x => x.alcunha === "Gente Boa"));
});

test("remover: apaga a conta e os resultados e bloqueia a alcunha", async () => {
  const mau = await jogador("Pior Nome"), antes = (await rank()).total;
  assert.equal((await modera("remover", "Pior Nome")).s, 200);
  assert.equal((await pede("GET", "conta", null, mau.sessao)).s, 401); assert.equal((await rank()).total, antes - 1);
  assert.equal((await pede("POST", "sessao", { alcunha: "Pior Nome", senha: mau.senha })).s, 401);
  assert.equal((await pede("POST", "conta", { alcunha: "pior nome", senha: crypto.randomUUID(), idade: true })).s, 400);
  assert.ok((await fila()).bloqueadas.some(x => x.alcunha === "piornome"));
  await modera("repor", "piornome"); assert.equal((await pede("POST", "conta", { alcunha: "Pior Nome", senha: crypto.randomUUID(), idade: true })).s, 201);
});

test("denúncias: limite por dia, e apagar a conta leva as que fez", async () => {
  const a = await jogador("Muitas Queixas"), senha = crypto.randomUUID();
  for (let i = 0; i < 21; i++) {
    assert.equal((await pede("POST", "conta", { alcunha: "Alvo " + i, senha, idade: true })).s, 201);
    assert.equal((await pede("POST", "denuncia", { alcunha: "Alvo " + i }, a.sessao)).s, i < 20 ? 201 : 429);
  }
  assert.equal((await pede("DELETE", "conta", { senha: a.senha }, a.sessao)).s, 204);
  assert.ok(!(await fila()).denunciadas.some(x => x.alcunha.startsWith("Alvo ")));
});

test("dobra: recusa um jogo jogado depressa demais para uma pessoa", async () => {
  await import(new URL("../server/lib/validar.js", import.meta.url));
  const D = globalThis.SalaLogica.dobra, corre = log => D.repetir({ diff: "s4", seed: "0003", log });
  let log = ""; while (!corre(log).over && log.length < 2000) log += [..."ldru"].find(c => corre(log + c).ok);
  const { d } = await pede("POST", "conta", { alcunha: "Teste Veloz", senha: crypto.randomUUID(), idade: true });
  const envia = tempo => pede("POST", "resultado", { jogo: "dobra", modo: "s4", seed: "0003", tempo, log }, d.sessao), minimo = Math.floor(log.length / 20);
  assert.ok(minimo >= 2, "o jogo de teste tem de ser comprido");
  for (const t of [0, minimo - 1]) { const r = await envia(t); assert.equal(r.s, 422, t + " s: " + JSON.stringify(r.d)); assert.match(r.d.erro, /tempo deste jogo não é possível/); }
  const r = await envia(minimo); assert.equal(r.s, 201, JSON.stringify(r.d)); assert.equal(r.d.pontos, corre(log).score);
});
