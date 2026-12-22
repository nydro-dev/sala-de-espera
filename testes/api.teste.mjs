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
  proc = spawn(process.execPath, [W, "pages", "dev", site, "--port", String(PORTA), "--ip", "127.0.0.1", "--persist-to", estado, "--binding", "MODERACAO_CHAVE=" + CHAVE], { env, stdio: "pipe" }); let log = ""; proc.stdout.on("data", d => log += d); proc.stderr.on("data", d => log += d);
  for (let i = 0; ; i++) { try { if ((await fetch(URL0 + "/api/ranking?jogo=sudoku&modo=easy")).ok) break; } catch (e) {} if (i > 90) throw new Error("O servidor não arrancou:\n" + log.slice(-1500)); await new Promise(r => setTimeout(r, 1000)); }
}, { timeout: 180000 });
after(async () => { if (proc.pid) { if (process.platform === "win32") try { execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" }); } catch (e) {} else proc.kill("SIGTERM"); } await new Promise(r => setTimeout(r, 1500)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (e) {} });
const pede = async (m, c, corpo, sessao) => { const r = await fetch(URL0 + "/api/" + c, { method: m, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao ? { Authorization: "Bearer " + sessao } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined }), t = await r.text(); return { s: r.status, d: t && r.headers.get("content-type")?.includes("json") ? JSON.parse(t) : null }; };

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

test("visitas e pedidos errados", async () => {
  assert.equal((await pede("POST", "visita", { r: "novo", o: "direto" })).s, 204); assert.equal((await pede("POST", "visita", { r: "x" })).s, 400);
  assert.equal((await pede("GET", "ranking?jogo=x&modo=y")).s, 400); assert.equal((await pede("GET", "resultado")).s, 405);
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
