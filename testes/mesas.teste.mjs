/* Mesas de Sueca, Bisca e Dominó com amigos: a partida sem rede, o servidor a sério (base local do wrangler) e a app em vários browsers. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { arranca, pagina } from "./ajuda.mjs";
import "../js/logic/base.js";
import "../js/logic/sueca.js";
import "../js/logic/bisca.js";
import "../js/logic/domino.js";
import "../js/logic/mesa.js";
const { rng, mesa: M } = globalThis.SalaLogica;
const PORTA = 8801, URL0 = "http://127.0.0.1:" + PORTA + "/", dir = fs.mkdtempSync(path.join(os.tmpdir(), "sala-mesas-")), estado = path.join(dir, "estado"), site = path.join(dir, "site");
const W = path.resolve("node_modules/wrangler/bin/wrangler.js"), env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
let proc, A;
before(async () => {
  fs.mkdirSync(site); for (const f of ["_headers", "index.html", "privacidade.html", "sw.js", "manifest.webmanifest", "css", "js", "img", "fonts", "icone-senha-192.png"]) fs.cpSync(f, path.join(site, f), { recursive: true });
  for (const f of ["wrangler.toml", "functions", "server", "js"]) fs.cpSync(f, path.join(dir, f), { recursive: true });
  for (const f of ["server/visitas.sql", "server/online.sql", "server/moderacao.sql"]) execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--file", f, "--yes"], { env, cwd: dir, stdio: "pipe" });
  proc = spawn(process.execPath, [W, "pages", "dev", site, "--port", String(PORTA), "--ip", "127.0.0.1", "--inspector-port", String(PORTA + 1000), "--persist-to", estado], { env, cwd: dir, stdio: "pipe" }); let log = ""; proc.stdout.on("data", d => log += d); proc.stderr.on("data", d => log += d); 
  for (let i = 0; ; i++) { try { if ((await fetch(URL0 + "api/ranking?jogo=sudoku&modo=easy")).ok) break; } catch (e) {} if (i > 90) throw new Error("O servidor não arrancou:\n" + log.slice(-1500)); await new Promise(r => setTimeout(r, 1000)); }
  A = await arranca();
}, { timeout: 180000 });
after(async () => { await A?.fim(); if (proc?.pid) { if (process.platform === "win32") try { execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" }); } catch (e) {} else proc.kill("SIGTERM"); } await new Promise(r => setTimeout(r, 1500)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (e) {} });

const pede = async (m, c, corpo, sessao) => { const r = await fetch(URL0 + "api/" + c, { method: m, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao ? { Authorization: "Bearer " + sessao } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined }), t = await r.text(); return { s: r.status, d: t && r.headers.get("content-type")?.includes("json") ? JSON.parse(t) : null }; };
const conta = async alcunha => {
  const senha = crypto.randomUUID(), { s, d } = await pede("POST", "conta", { alcunha, senha, idade: true }); assert.equal(s, 201, JSON.stringify(d));
  return { alcunha, senha, sessao: d.sessao, me: (corpo, ok = 200) => pede("POST", "mesas", corpo, d.sessao).then(r => (assert.equal(r.s, ok, JSON.stringify([corpo, r.d])), r.d)), mesa: (id, v = 0) => pede("GET", "mesas?id=" + id + "&v=" + v, null, d.sessao), ve: () => pede("GET", "amigos", null, d.sessao).then(r => r.d) };
};
const junta = async (a, b) => { const cod = (await pede("POST", "convite", {}, b.sessao)).d.codigo; assert.equal((await pede("POST", "amigos", { acao: "convite", codigo: cod }, a.sessao)).s, 200); return [(await b.ve()).eu.id, (await a.ve()).eu.id]; };
/* A mão como a vê quem recebeu "d": o que se sabe e quem tem a vez. */
const ver = d => { const R = M.REGRAS[d.jogo], j = M.refaz(R, d.jogada.ini, d.jogada.saidas); return { R, j, vez: d.fim ? -1 : R.vez(j) }; };

test("cada lugar só recebe as cartas que pode ver", () => {
  for (const [jogo, n] of [["sueca", 4], ["bisca", 2], ["bisca", 4]]) for (let q = 0; q < 6; q++) {
    const R = M.REGRAS[jogo], r = rng(jogo + n + q), ini = R.dar(q % n, r, n), real = M.refaz(R, ini, []);
    while (true) {
      for (let p = 0; p < n; p++) {
        const v = M.vista(R, ini, real.saidas, p), eu = M.refaz(R, v, real.saidas), sabe = new Set([...real.saidas, ...real.maos[p], ini.carta]);
        assert.deepEqual([...eu.maos[0]].sort(), [...real.maos[p]].sort()); assert.equal((R.vez(eu) + p) % n, R.vez(real)); assert.deepEqual(p % 2 ? [eu.pontos[1], eu.pontos[0]] : eu.pontos, real.pontos);
        for (const c of JSON.stringify(v).match(/"[EOPC][2-7QJKA]"/g).map(x => x.slice(1, 3))) assert.ok(sabe.has(c), "chegou uma carta que não devia: " + c);
      }
      if (real.saidas.length === 40) break; R.joga(real, R.simples(real, r));
    }
  }
});

test("Dominó: cada lugar só recebe as pedras que pode ver, e no fim veem-se todas", () => {
  const R = M.REGRAS.domino, certa = x => x[0] <= x[1] ? x : x[1] + x[0];
  for (const n of [4, 2]) for (let q = 0; q < 10; q++) {
    const r = rng("dom" + n + q), ini = R.dar(q % 2 ? q % n : -1, r, n), real = M.refaz(R, ini, []), tirou = ini.maos.map(() => new Set());
    while (true) {
      for (let p = 0; p < n; p++) {
        const v = M.vista(R, ini, real.saidas, p), eu = M.refaz(R, v, real.saidas), sabe = new Set([...real.linha.map(certa), ...real.maos[p], ...ini.maos[p], ...tirou[p], ini.saida]);
        assert.deepEqual([...eu.maos[0]].sort(), [...real.maos[p]].sort()); assert.equal((R.vez(eu) + p) % n, R.vez(real)); assert.deepEqual(eu.linha, real.linha); assert.deepEqual(p % 2 ? [eu.pontos[1], eu.pontos[0]] : eu.pontos, real.pontos);
        const vistas = [...v.maos.flat(), ...v.monte].filter(x => x !== "?"); if (real.fim) { assert.equal(vistas.length, 28); assert.equal((eu.fim.sai + p) % n, real.fim.sai); } else for (const x of vistas) assert.ok(sabe.has(x), "chegou uma pedra que não devia: " + x);
      }
      if (real.fim) break; const p = R.vez(real), t = R.joga(real, R.simples(real, r)); if (t && t.tiradas) tirou[p].add(t.tiradas[0].c);
    }
  }
});

test("Dominó: passar não gasta o tempo de ninguém, e a partida vai até aos 100", () => {
  const R = M.REGRAS.domino, r = rng("passa"), d = { l: [{ c: 1 }, null, { c: 2 }, null], d: null, placar: [0, 0] }; M.preenche(d); let t = M.daMao(R, d, 0, r);
  for (let mao = 0; mao < 60; mao++) {
    while (!d.fim) { assert.ok(t > 0); const p = M.vezDe(R, d), j = M.refaz(R, d.d.ini, d.d.saidas); assert.ok([0, 2].includes(p)); assert.equal(R.forcada(j), ""); d.d.saidas.push(R.simples(j, r)); t = M.avanca(R, d, 0, r); }
    if (M.acabou(R, d)) break; const sai = R.seguinte(M.refaz(R, d.d.ini, d.d.saidas)); t = M.daMao(R, d, 0, r); assert.equal(d.d.ini.abre, sai);
  }
  assert.ok(Math.max(...d.placar) >= 100); assert.equal(t, 0); M.daMao(R, d, 0, r); assert.deepEqual(d.antes, [0, 0]); assert.equal(d.d.ini.saida, "66");
});

test("a partida anda sozinha quando é preciso, e para quando não está ninguém", () => {
  const R = M.REGRAS.sueca, r = rng("partida"), d = { l: [{ c: 1 }, null, { c: 2 }, null], d: null, placar: [0, 0] }; M.preenche(d); assert.deepEqual(d.l.map(s => s.b || 0), [0, 2, 0, 1]);
  let t = M.daMao(R, d, 0, r); assert.ok(t > 45000);
  for (let k = 0; k < 40 && !d.fim; k++) { const p = M.vezDe(R, d); assert.ok([0, 2].includes(p)); const j = M.refaz(R, d.d.ini, d.d.saidas); d.d.saidas.push(R.simples(j, r)); t = M.avanca(R, d, 0, r); }
  assert.ok(d.fim && t); assert.equal(d.d.saidas.length, 40); assert.ok(d.placar[0] + d.placar[1] <= 4);
  M.prazoPassou(R, d, 0, r); assert.equal(d.mao, 2); const a = M.vezDe(R, d); M.prazoPassou(R, d, 0, r); assert.equal(d.l[a].a, 1); assert.equal(M.presentes(d).length, 1);
  const n = d.d.saidas.length; t = M.prazoPassou(R, d, 0, r); assert.equal(M.presentes(d).length, 0); assert.equal(t, 0); assert.ok(d.d.saidas.length <= n + 4, "sem ninguém presente, a mesa espera");
});

test("servidor: repetir um pedido que já não muda nada não dá erro", async () => {
  const a = await conta("Rita M"), z = await conta("Olga M"), m = await a.me({ acao: "criar", jogo: "sueca", n: 4, para: [] });
  const um = await a.me({ acao: "comecar", id: m.id }), dois = await a.me({ acao: "comecar", id: m.id }); assert.equal(dois.mao, 1); assert.equal(dois.v, um.v);
  await a.me({ acao: "voltar", id: m.id }); await a.me({ acao: "frase", id: m.id, f: 1 }); await a.me({ acao: "frase", id: m.id, f: 2 });
  await z.me({ acao: "sair", id: m.id }); assert.equal((await a.mesa(m.id)).s, 200);
});

test("servidor: convites, lugares, jogadas a sério e recusas", async () => {
  const a = await conta("Ana M"), b = await conta("Bento M"), c = await conta("Carla M"), z = await conta("Zeferino M"), [idb] = await junta(a, b);
  assert.equal((await pede("POST", "mesas", { acao: "criar", jogo: "sueca", n: 4 })).s, 401);
  await a.me({ acao: "criar", jogo: "sueca", n: 2 }, 400); await a.me({ acao: "criar", jogo: "constructor", n: 4 }, 400); await a.me({ acao: "criar", jogo: "sueca", n: 4, para: [999] }, 403);
  let da = await a.me({ acao: "criar", jogo: "sueca", n: 4, para: [idb] }); const id = da.id; assert.match(da.codigo, /^MESA-[0-9A-Z]{7}$/); assert.deepEqual(da.lugares.slice(1), [null, null, null]);
  const cv = (await b.ve()).mesas[0]; assert.deepEqual([cv.id, cv.sentado, cv.de], [id, false, "Ana M"]);
  assert.equal((await z.mesa(id)).s, 403); await z.me({ acao: "entrar", id }, 403); await b.me({ acao: "comecar", id }, 403);
  assert.equal((await pede("GET", "mesas?codigo=" + da.codigo.toLowerCase())).d.de, "Ana M");
  await b.me({ acao: "entrar", id }); await c.me({ acao: "entrar", codigo: da.codigo }); let dc = await c.me({ acao: "entrar", codigo: da.codigo }); assert.equal(dc.lugares.filter(Boolean).length, 3);
  await b.me({ acao: "comecar", id }, 403);
  /* Trocar os pares dá a volta a toda a gente. */
  const pares = new Set(); for (let k = 0; k < 3; k++) { da = await a.me({ acao: "rodar", id }); pares.add(da.lugares[2]?.n || "livre"); } assert.equal(pares.size, 3);
  /* Um pedido à espera responde assim que há novidades. */
  const v = da.v, t0 = Date.now(), espera = b.mesa(id, v); setTimeout(() => a.me({ acao: "comecar", id }), 1200); const n = await espera; assert.ok(n.d.v > v && n.d.jogada, "devia vir com o jogo começado"); assert.ok(Date.now() - t0 < 5000);
  const gente = [a, b, c]; let vistas = 0;
  for (let k = 0; k < 60; k++) {
    const ds = await Promise.all(gente.map(x => x.mesa(id).then(r => r.d))); if (ds[0].fim) break;
    const q = ds.findIndex(d => ver(d).vez === 0); assert.ok(q >= 0, "tem de ser a vez de uma das três"); const { R, j } = ver(ds[q]), m = { acao: "jogar", id, mao: ds[q].mao, k: j.saidas.length };
    if (k === 0) { const o = (q + 1) % 3; await gente[o].me({ ...m, carta: ver(ds[o]).j.maos[0][0] }, 409); await gente[q].me({ ...m, carta: "X9" }, 422); await gente[q].me({ ...m, k: 39, carta: j.maos[0][0] }, 409); }
    const mas = j.maos[0].filter(x => !R.legais(j.maos[0], j.vaza).includes(x)); if (mas.length) { vistas++; await gente[q].me({ ...m, carta: mas[0] }, 422); }
    const boa = R.legais(j.maos[0], j.vaza)[0], r = await Promise.all([pede("POST", "mesas", { ...m, carta: boa }, gente[q].sessao), pede("POST", "mesas", { ...m, carta: boa }, gente[q].sessao)]);
    assert.deepEqual(r.map(x => x.s).sort(), [200, 409], "a mesma carta mandada duas vezes só conta uma");
  }
  assert.ok(vistas > 0); da = (await a.mesa(id)).d; const db = (await b.mesa(id)).d; assert.ok(da.fim); assert.equal(da.jogada.saidas.length, 40); assert.equal(da.placar[0] + da.placar[1], db.placar[0] + db.placar[1]);
  /* Outra mão só depois de todos os presentes a pedirem. */
  assert.equal((await a.me({ acao: "dar", id, mao: 1 })).mao, 1); await b.me({ acao: "dar", id, mao: 1 }); assert.equal((await c.me({ acao: "dar", id, mao: 1 })).mao, 2);
  /* Quem sai dá o lugar a uma personagem, volta ao mesmo sítio, e a mesa passa para outra pessoa. */
  await a.me({ acao: "sair", id }); assert.equal((await a.mesa(id)).s, 403); const d2 = (await b.mesa(id)).d; assert.equal(d2.lugares.filter(s => s.id).length, 2); assert.equal(d2.lugares.filter(s => s.dono).length, 1);
  const antes = (await c.mesa(id)).d.lugares.findIndex(s => s.b && !da.lugares.some(q => q.b === s.b)); await a.me({ acao: "entrar", codigo: da.codigo }); assert.equal((await c.mesa(id)).d.lugares.findIndex(s => s.n === "Ana M"), antes);
  assert.equal((await b.me({ acao: "frase", id, f: 2 })).fala.f, 2); await b.me({ acao: "frase", id, f: 99 }, 400);
  /* Apagar a conta fecha a mesa; a última pessoa a sair também. */
  assert.equal((await pede("DELETE", "conta", { senha: a.senha }, a.sessao)).s, 204); assert.equal((await b.mesa(id)).s, 404); assert.equal((await b.ve()).mesas.length, 0);
  const s = await b.me({ acao: "criar", jogo: "bisca", n: 2 }); await b.me({ acao: "sair", id: s.id }); assert.equal((await b.mesa(s.id)).s, 404);
});

test("servidor: uma partida inteira entre duas pessoas conta para a época, uma só vez", async () => {
  const a = await conta("Ana Época"), b = await conta("Bento Época"), [idb] = await junta(a, b), gente = [a, b], ep = x => pede("GET", "epoca", null, x.sessao).then(r => (assert.equal(r.s, 200, JSON.stringify(r.d)), r.d));
  const { id } = await a.me({ acao: "criar", jogo: "bisca", n: 2, para: [idb] }); await b.me({ acao: "entrar", id }); await a.me({ acao: "comecar", id });
  let ds; for (let k = 0; k < 500; k++) {
    ds = await Promise.all(gente.map(x => x.mesa(id).then(r => r.d)));
    if (ds[0].fim) { if (Math.max(...ds[0].placar) >= 4) break; assert.equal((await ep(a)).gente[0].mesa, null, "uma mão não é uma partida"); for (const x of gente) await x.me({ acao: "dar", id, mao: ds[0].mao }); continue; }
    const q = ds.findIndex(d => ver(d).vez === 0), { R, j } = ver(ds[q]); await gente[q].me({ acao: "jogar", id, mao: ds[q].mao, k: j.saidas.length, carta: R.legais(j.maos[0], j.vaza)[0] });
  }
  assert.ok(Math.max(...ds[0].placar) >= 4, "a partida tinha de acabar"); const l = (await ep(a)).gente; assert.deepEqual(l.map(x => [x.pos, x.pontos, x.mesa]), [[1, 6, [6, 1, 1]], [2, 2, [2, 0, 1]]]);
  for (const x of gente) await x.me({ acao: "dar", id, mao: ds[0].mao }); assert.deepEqual((await ep(b)).gente.map(x => x.pontos), [6, 2], "começar outra partida não mexe no que está feito");
  assert.equal(l[0].alcunha, ds[0].placar[0] > ds[0].placar[1] ? "Ana Época" : "Bento Época", "ganha quem ganhou à mesa");
});

const transborda = p => p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("#modal-body")].map(b => b.scrollWidth - b.clientWidth)));
const entra = c => ({ online: { alcunha: c.alcunha, sessao: c.sessao }, "duelPass:off": true, "seenHelp:sueca": true, "seenHelp:bisca": true, "seenHelp:domino": true });
const foto = async (p, n) => { if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, n + ".png") }); };
/* O botão do resultado. Uma mão com as dez vazas (menos de 1% das vezes) ganha logo a partida, e aí o botão tem outro nome. */
const outra = p => p.locator("#modal").getByRole("button", { name: /^(Dar outra vez|Nova partida)$/ }).click();
/* Joga em todas as páginas até aparecer o resultado da mão em cada uma. */
async function ateAoFim(ps, segundos = 100, meio) {
  const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < segundos * 1000) {
    const f = await Promise.all(ps.map(p => p.evaluate(() => { if (document.querySelector("#modal[open] .result")) return true; const l = document.querySelector(".su-carta:not(:disabled),.do-pedra:not(:disabled)"); if (l) l.click(); const a = document.querySelector(".do-alvo"); if (a) a.click(); return false; })));
    if (f.every(Boolean)) return; if (++k === 25 && meio) await meio(); await new Promise(r => setTimeout(r, 120));
  }
  throw new Error("a mão não acabou: " + JSON.stringify(await Promise.all(ps.map(p => p.evaluate(() => document.querySelector(".su-convite")?.textContent)))));
}

test("na app: Sueca entre dois aparelhos, com link, personagens, conversa e outra mão", async () => {
  const a = await conta("Ana Sueca"), pa = await pagina(A.b, URL0, { parado: true, guardado: entra(a) }), p = pa.p;
  await p.evaluate(() => { location.hash = "#/sueca"; }); await p.getByRole("button", { name: "Com amigos" }).click(); await p.getByRole("button", { name: "Pôr a mesa" }).click();
  const cod = await p.locator(".ms-cod b").textContent(); assert.ok(await transborda(p) <= 0); await foto(p, "espera-375");
  /* Quem recebe o link não tem conta: cria-a e senta-se logo. */
  const pb = await pagina(A.b, URL0, { largura: 1280, tema: "dark", parado: true, guardado: { "duelPass:off": true, "seenHelp:sueca": true }, caminho: "#/mesa/" + cod }), q = pb.p;
  await q.getByText("tem um lugar para ti numa mesa de Sueca").waitFor(); await foto(q, "convite-1280"); await q.getByRole("button", { name: "Criar conta" }).click();
  await q.locator("#ol-nick").fill("Bento Sueca"); await q.locator("#ol-pw").fill(crypto.randomUUID()); await q.locator("#ol-age").check(); await q.locator("#modal-foot").getByRole("button", { name: "Criar conta" }).click();
  await q.getByRole("button", { name: "Já guardei" }).click(); await q.getByText("À espera que Ana Sueca comece").waitFor(); await foto(q, "espera-1280");
  await p.locator(".su-pessoa", { hasText: "Bento Sueca" }).waitFor(); await p.getByRole("button", { name: "Trocar pares" }).click(); await p.locator(".ms-par").waitFor();
  await p.getByRole("button", { name: "Começar" }).click(); await q.locator(".su-carta").first().waitFor();
  await ateAoFim([p, q], 110, async () => { await foto(p, "jogo-375"); await foto(q, "jogo-1280"); await p.getByRole("button", { name: "Dizer qualquer coisa" }).click(); await foto(p, "frases-375"); await p.getByRole("button", { name: "Bem jogado!" }).click(); await q.locator(".su-fala", { hasText: "Bem jogado!" }).waitFor({ timeout: 6000 }); });
  await foto(p, "fim-375"); const pts = async x => (await x.locator("#modal .big").textContent()).split("a ").map(Number), [x, y] = [await pts(p), await pts(q)]; assert.equal(x[0] + x[1], 120); assert.ok(x[0] === y[0] || x[0] === y[1]);
  await outra(p); await p.getByText("À espera de Bento Sueca").waitFor(); await outra(q); await p.locator(".su-carta").first().waitFor();
  /* Sair a meio e voltar pela lista. */
  await q.evaluate(() => { location.hash = ""; }); await q.locator("#m-amigos").click(); await q.getByRole("button", { name: "Voltar à mesa de Sueca" }).click(); await q.locator(".su-carta").first().waitFor();
  await q.getByRole("button", { name: "Sair da mesa" }).click(); await q.locator("#modal-foot").getByRole("button", { name: "Sair", exact: true }).click(); await q.locator("#v-menu").waitFor(); await p.waitForFunction(() => ![...document.querySelectorAll(".su-pessoa")].some(e => /Bento/.test(e.textContent)));
  /* Ao sair, o pedido que estava à espera de novidades acaba com 403: é o esperado. */
  assert.deepEqual(pa.erros, []); assert.deepEqual(pb.erros.filter(x => !/403/.test(x)), []); await pa.c.close(); await pb.c.close();
});

test("na app: Bisca a dois, chamada pela lista de amigos, com uma falha de rede pelo meio", async () => {
  const a = await conta("Ana Bisca"), b = await conta("Bento Bisca"); await junta(a, b);
  const pa = await pagina(A.b, URL0, { largura: 1280, parado: true, guardado: entra(a) }), pb = await pagina(A.b, URL0, { largura: 320, parado: true, guardado: entra(b) }), p = pa.p, q = pb.p;
  await p.locator("#m-amigos").click(); await p.getByRole("button", { name: "Jogar às cartas ou ao Dominó" }).click(); await p.locator(".am-jogos button", { hasText: "Bisca a dois" }).click(); await p.locator(".am-esc").click(); await foto(p, "nova-1280"); await p.getByRole("button", { name: "Pôr a mesa" }).click(); await p.locator(".ms-cod").waitFor();
  await q.evaluate(() => Sala.amigos.atualiza(true)); await q.locator("#m-amigos small", { hasText: "Chamam-te para a mesa" }).waitFor(); await q.locator("#m-amigos").click(); await q.getByText("Ana Bisca chama-te", { exact: true }).waitFor(); assert.ok(await transborda(q) <= 0); await foto(q, "chamada-320");
  await q.getByRole("button", { name: "Sentar-me à mesa de Bisca" }).click(); await q.getByText("À espera que Ana Bisca comece").waitFor(); assert.ok(await transborda(q) <= 0);
  await p.getByText("Estão todos.").waitFor(); await p.getByRole("button", { name: "Começar" }).click();
  await ateAoFim([p, q], 110, async () => { await foto(p, "bisca-1280"); await foto(q, "bisca-320"); await pb.c.setOffline(true); await new Promise(r => setTimeout(r, 3000)); await pb.c.setOffline(false); });
  const t = await Promise.all([p, q].map(x => x.locator("#modal .big").textContent())); assert.deepEqual(t[0].split("a ").map(Number), t[1].split("a ").map(Number).reverse());
  for (const e of [pa.erros, pb.erros]) assert.deepEqual(e.filter(x => !/Failed to load|ERR_INTERNET/.test(x)), []); await pa.c.close(); await pb.c.close();
});

for (const n of [4, 2]) test("na app: Dominó a " + n + ", entre dois aparelhos, até contar as pintas", async () => {
  const a = await conta("Ana Dom " + n), b = await conta("Bento Dom " + n), m = await a.me({ acao: "criar", jogo: "domino", n }); await b.me({ acao: "entrar", codigo: m.codigo }); if (n === 4) await a.me({ acao: "rodar", id: m.id });
  const pa = await pagina(A.b, URL0, { parado: true, guardado: entra(a) }), pb = await pagina(A.b, URL0, { largura: 1280, tema: "dark", parado: true, guardado: entra(b) }), p = pa.p, q = pb.p;
  for (const x of [p, q]) await x.evaluate(id => { location.hash = "#/domino/m" + id; }, m.id); await p.locator(".ms-cod").waitFor(); await foto(p, "domino-espera-" + n); await p.getByRole("button", { name: "Começar" }).click(); await q.locator(".do-pedra").first().waitFor();
  await ateAoFim([p, q], 110, async () => { await foto(p, "domino-375-" + n); await foto(q, "domino-1280-" + n); });
  await foto(p, "domino-fim-" + n); const da = (await a.mesa(m.id)).d, db = (await b.mesa(m.id)).d; assert.ok(da.fim && db.fim); const v = Math.max(...da.placar);
  for (const x of [p, q]) { assert.equal(parseInt((await x.locator("#modal .big").textContent()).replace("+", "")), v); assert.equal(await x.locator(".do-abertas").count(), n - 1); assert.equal(await x.locator(".do-abertas i:empty").count(), 0); }
  await outra(p); await outra(q); let d = da; while (d.mao === da.mao) d = (await a.mesa(m.id, d.v)).d; /* só depois de o servidor dar a mão nova */
  await p.waitForFunction(() => !document.querySelector("#modal[open]") && document.querySelectorAll(".do-pedra[data-p]").length >= 7);
  /* Uma pedra que não se tem não entra. Ninguém está a carregar em nada, por isso a mesa fica como a vimos. */
  await a.me({ acao: "jogar", id: m.id, mao: d.mao, k: d.jogada.saidas.length, carta: "77D" }, ver(d).vez === 0 ? 422 : 409);
  assert.deepEqual([...pa.erros, ...pb.erros], []); await pa.c.close(); await pb.c.close();
});
