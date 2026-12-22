/* O servidor do ranking, com a base local do wrangler (nunca a que está no ar). */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const PORTA = 8799, URL0 = "http://127.0.0.1:" + PORTA, dir = fs.mkdtempSync(path.join(os.tmpdir(), "sala-api-")), estado = path.join(dir, "estado"), site = path.join(dir, "site");
const W = path.resolve("node_modules/wrangler/bin/wrangler.js"), env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
let proc;
before(async () => {
  fs.mkdirSync(site); fs.copyFileSync("index.html", path.join(site, "index.html"));
  for (const f of ["server/visitas.sql", "server/online.sql"]) execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--file", f, "--yes"], { env, stdio: "pipe" });
  proc = spawn(process.execPath, [W, "pages", "dev", site, "--port", String(PORTA), "--ip", "127.0.0.1", "--persist-to", estado], { env, stdio: "pipe" }); let log = ""; proc.stdout.on("data", d => log += d); proc.stderr.on("data", d => log += d);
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
