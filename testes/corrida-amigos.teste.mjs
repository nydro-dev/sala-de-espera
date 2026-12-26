/* Bólide, corridas com amigos: o servidor a sério (o site e o Worker das salas, na base local do wrangler), com ligações em direto. A sala sem rede está em sala-corrida.teste.mjs. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import "../js/data/circuito-barlavento.js";
import "../js/data/circuito-linha.js";
import "../js/data/circuito-tropico.js";
import "../js/logic/bolide.js";
import "../js/logic/corrida.js";
import "../js/logic/rede.js";
import "../js/logic/aparelho.js";
const { bolide: B, rede: N, aparelho } = globalThis.SalaLogica, PORTA = 8803, SITE = "http://127.0.0.1:" + PORTA, dir = fs.mkdtempSync(path.join(os.tmpdir(), "sala-corridas-")), estado = path.join(dir, "estado");
const W = path.resolve("node_modules/wrangler/bin/wrangler.js"), env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, espera = ms => new Promise(r => setTimeout(r, ms));
let proc;
before(async () => {
  /* com dois ficheiros de configuração, o wrangler vai buscar o site à pasta que está no wrangler.toml (.publicar) */
  fs.mkdirSync(path.join(dir, ".publicar")); for (const f of ["_headers", "index.html", "privacidade.html", "sw.js", "manifest.webmanifest", "css", "js", "img", "fonts", "icone-senha-192.png"]) fs.cpSync(f, path.join(dir, ".publicar", f), { recursive: true });
  for (const f of ["wrangler.toml", "functions", "server", "js", "corridas"]) fs.cpSync(f, path.join(dir, f), { recursive: true });
  for (const f of ["server/visitas.sql", "server/online.sql", "server/moderacao.sql"]) execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--file", f, "--yes", "-c", "wrangler.toml"], { env, cwd: dir, stdio: "pipe" });
  proc = spawn(process.execPath, [W, "pages", "dev", "-c", "wrangler.toml", "-c", "corridas/wrangler.toml", "--port", String(PORTA), "--ip", "127.0.0.1", "--inspector-port", String(PORTA + 1000), "--persist-to", estado], { env, cwd: dir, stdio: "pipe" }); let log = ""; proc.stdout.on("data", d => log += d); proc.stderr.on("data", d => log += d);
  for (let i = 0; ; i++) { try { if ((await fetch(SITE + "/api/corrida?codigo=AAAAAAA")).status === 404) break; } catch (e) {} if (i > 90) throw new Error("O servidor não arrancou:\n" + log.slice(-1500)); await espera(1000); }
}, { timeout: 180000 });
after(async () => { if (proc?.pid) { if (process.platform === "win32") try { execFileSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" }); } catch (e) {} else proc.kill("SIGTERM"); } await espera(1500); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch (e) {} });

const pede = async (m, c, corpo, sessao) => { const r = await fetch(SITE + "/api/" + c, { method: m, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao ? { Authorization: "Bearer " + sessao } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined }), t = await r.text(); return { s: r.status, d: t && r.headers.get("content-type")?.includes("json") ? JSON.parse(t) : null }; };
const conta = async alcunha => { const senha = crypto.randomUUID(), { s, d } = await pede("POST", "conta", { alcunha, senha, idade: true }); assert.equal(s, 201, JSON.stringify(d)); return { senha, sessao: d.sessao }; };
const cria = async (sessao, opc, ok = 200) => { const { s, d } = await pede("POST", "corrida", { acao: "criar", opc }, sessao); assert.equal(s, ok, JSON.stringify(d)); return d; };
const entra = async (codigo, nome, ok = 200, o, sessao) => { const { s, d } = await pede("POST", "corrida", { acao: "entrar", codigo, nome, ...o }, sessao); assert.equal(s, ok, JSON.stringify(d)); return d; };
const resumo = codigo => pede("GET", "corrida?codigo=" + codigo);
const bd = q => JSON.parse(execFileSync(process.execPath, [W, "d1", "execute", "sala-de-espera", "--local", "--persist-to", estado, "--json", "--command", q, "-c", "wrangler.toml"], { env, cwd: dir, stdio: ["ignore", "pipe", "ignore"] }))[0].results;
/* Uma ligação em direto. fecho: o código com que o servidor a fechou (1006: nem a abriu); ate(f): espera por uma mensagem de texto em que f dê verdade. */
const abertas = new Set();
function liga(codigo, ola, Origin = SITE) {
  const ws = new WebSocket(SITE.replace("http", "ws") + "/api/corrida?codigo=" + codigo, { headers: { Origin } }), chegou = [], olha = new Set(), l = { ws, chegou, sala: null, diz: d => ws.send(typeof d === "string" || d instanceof Uint8Array ? d : JSON.stringify(d)), bytes: () => {} }; ws.binaryType = "arraybuffer"; abertas.add(ws); ws.onerror = () => {};
  ws.onmessage = e => { if (typeof e.data !== "string") return l.bytes(e.data); const m = e.data === "." ? { t: "." } : JSON.parse(e.data); if (m.t === "sala") l.sala = m; chegou.push(m); for (const f of olha) f(m); };
  l.fecho = new Promise(r => { ws.onclose = e => { abertas.delete(ws); l.codigo = e.code; r(e.code); }; }); l.aberta = new Promise((r, e) => { ws.onopen = () => { if (ola) l.diz({ t: "ola", v: N.VERSAO, ...ola }); r(l); }; l.fecho.then(c => e(new Error("não abriu: " + c))); }); l.aberta.catch(() => {});
  l.ate = (f, quem = "", ms = 8000) => { const j = chegou.find(f); return j ? Promise.resolve(j) : new Promise((r, e) => { const g = m => { if (f(m)) { olha.delete(g); clearTimeout(t); r(m); } }, t = setTimeout(() => { olha.delete(g); e(new Error("não chegou: " + (quem || f) + "\n" + JSON.stringify(chegou.slice(-3)))); }, ms); olha.add(g); }); }; return l;
}
const naSala = async (codigo, q) => { const l = await liga(codigo, { b: q.bilhete }).aberta; await l.ate(m => m.t === "sala"); l.id = q.id; return l; };
after(() => { for (const w of abertas) w.close(); });

test("para abrir uma sala é preciso conta; para entrar basta o código e um nome que se possa usar", async () => {
  await cria(undefined, {}, 401); const dono = await conta("Dona Sala"), s = await cria(dono.sessao, { pista: "linha", voltas: 5, carros: 4, nivel: "xpto", outra: 1 }); assert.match(s.codigo, /^[0-9A-HJKMNP-TV-Z]{7}$/);
  for (const c of ["", "abc", "ZZZZZZZ", "<script>", "a".repeat(400)]) { assert.equal((await resumo(encodeURIComponent(c))).s, 404); await entra(c, "Ana", 404); }
  for (const n of ["", "A", "x".repeat(17), "<b>Ana</b>", "m3rda", "Moderador", "Sala de Espera", "\u0410na", "\u3164\u3164", "..", null, 7, {}]) assert.match((await entra(s.codigo, n, 400)).erro, /nome|letras/i, String(n));
  assert.equal((await pede("POST", "corrida", { acao: "outra" })).s, 400); assert.equal((await fetch(SITE + "/api/corrida", { method: "POST", body: "[" })).status, 400); assert.equal((await fetch(SITE + "/api/corrida", { method: "DELETE" })).status, 405);
  const a = await entra(" bólide-" + s.codigo.toLowerCase().replace(/^(...)/, "$1 "), "Ana"), b = await entra(s.codigo, "ana"); assert.deepEqual((await resumo(s.codigo)).d, { de: "Dona Sala", nomes: [], cheia: false, aCorrer: false, pista: "linha", voltas: 5 });
  const l = [await naSala(s.codigo, s), await naSala(s.codigo, a), await naSala(s.codigo, b)]; await l[0].ate(m => m.t === "sala" && m.gente.length === 3); assert.deepEqual(l[0].sala.gente.map(g => [g.n, g.c]), [["Dona Sala", "casa"], ["Ana", "maximo"], ["ana 2", "luis"]]); assert.equal(l[0].sala.opc.nivel, "medio", "o que não existe não muda nada");
  assert.deepEqual((await resumo(s.codigo)).d.nomes, ["Dona Sala", "Ana", "ana 2"]); const outra = await conta("Convidado Dois"), c = await entra(s.codigo, "Um nome qualquer", 200, {}, outra.sessao), k = await naSala(s.codigo, c); assert.equal(k.sala.gente[3].n, "Convidado Dois", "quem tem conta entra com a alcunha");
  assert.ok(!JSON.stringify([l[0].chegou, (await resumo(s.codigo)).d]).match(/bilhete|"b":|conta/), "os bilhetes e as contas não saem do servidor"); for (const x of [...l, k]) x.ws.close();
});

test("a ligação: só a partir do próprio site, com o bilhete e a versão certos, e sem exageros", async () => {
  const s = await cria((await conta("Porteiro")).sessao, {}), fecho = async (...a) => { const l = liga(s.codigo, ...a); return Promise.race([l.fecho, espera(7000).then(() => "aberta")]); };
  assert.equal(await fecho({ b: s.bilhete }, "https://outro.example"), 1006, "de outro site nem abre"); assert.equal(await liga("ZZZZZZZ", { b: s.bilhete }).fecho, 1006);
  assert.deepEqual(await Promise.all([fecho({ b: "x".repeat(32) }), fecho({ b: s.bilhete, v: N.VERSAO - 1 }), fecho({ b: s.bilhete, v: N.VERSAO + 1 }), fecho({ b: { a: 1 } })]), [4004, 4006, 1013, 4004], "a uma app antiga pede-se que se atualize; uma mais nova do que a sala tenta outra vez daí a pouco");
  const calado = await liga(s.codigo).aberta; calado.diz({ t: "cor", c: "luis" }); await espera(5600); assert.equal(calado.chegou.length, 0); assert.ok(calado.ws.readyState > 1, "quem não diz quem é fica sem ligação ao fim de cinco segundos");
  /* o que não se percebe não faz nada; o que é grande de mais ou vem depressa de mais fecha a ligação, e a sala continua para os outros */
  const a = await naSala(s.codigo, s), b = await naSala(s.codigo, await entra(s.codigo, "Ana")); for (const x of ["{", "[]", "7", "null", '{"t":7}', '{"t":"xpto"}', '{"t":"volta","r":1,"n":1,"s":50}', '{"t":"pronto","r":9}', '{"t":"tira","id":1}', '{"t":"opc","voltas":10}', new Uint8Array(0), new Uint8Array([1]), new Uint8Array(31), new Uint8Array([4, 1, 2])]) b.diz(x);
  b.diz("."); await b.ate(m => m.t === ".", "a resposta a quem pergunta se ainda há ligação"); assert.deepEqual([b.sala.opc.voltas, b.sala.gente.length, b.sala.fase], [3, 2, "sala"]);
  b.diz("x".repeat(600)); assert.equal(await b.fecho, 4005); const c = await naSala(s.codigo, await entra(s.codigo, "Zé")); for (let j = 0; j < 400; j++) c.diz('{"t":"cor","c":"casa"}'); assert.equal(await c.fecho, 4005);
  /* o mesmo bilhete noutro aparelho: fica o último */
  const d = await naSala(s.codigo, s); assert.equal(await a.fecho, 4001); d.diz({ t: "opc", voltas: 1 }); await d.ate(m => m.t === "sala" && m.opc.voltas === 1, "a sala continua viva"); d.ws.close(1000); assert.equal(await d.fecho, 1000);
});

test("cabem dez pessoas; quem sai volta ao seu lugar; quem foi retirado não volta com a mesma conta; quem fez a sala manda", async () => {
  const dono = await conta("Quem Manda"), s = await cria(dono.sessao, {}), l = [await naSala(s.codigo, s)], g = []; for (let j = 1; j < 10; j++) { g.push(await entra(s.codigo, "Amigo " + j)); l.push(await naSala(s.codigo, g[j - 1])); }
  assert.match((await entra(s.codigo, "Mais um", 409)).erro, /cheia/); assert.equal((await resumo(s.codigo)).d.cheia, true); await l[0].ate(m => m.t === "sala" && m.gente.length === 10); assert.equal(new Set(l[0].sala.gente.map(q => q.c)).size, 10, "cada um com a sua pintura");
  l[3].ws.close(); await l[0].ate(m => m.t === "sala" && m.gente.some(q => q.n === "Amigo 3" && !q.l)); const volta = await entra(s.codigo, "Outro nome", 200, { bilhete: g[2].bilhete }); assert.equal(volta.id, g[2].id); l[3] = await naSala(s.codigo, volta); assert.equal(l[3].sala.gente.find(q => q.id === volta.id).n, "Amigo 3");
  l[1].diz({ t: "tira", id: g[1].id }); l[1].diz({ t: "comeca" }); l[9].diz({ t: "sai" }); assert.equal(await l[9].fecho, 4000); await l[0].ate(m => m.t === "sala" && m.gente.length === 9 && m.fase === "sala", "só manda quem fez a sala");
  const conhecido = await conta("Vai Fora"), x = await naSala(s.codigo, await entra(s.codigo, "", 200, {}, conhecido.sessao)); l[0].diz({ t: "tira", id: x.id }); assert.equal(await x.fecho, 4003); assert.match((await entra(s.codigo, "", 403, {}, conhecido.sessao)).erro, /não podes/);
  l[1].diz({ t: "cor", c: "casa" }); await espera(150); assert.equal(l[1].sala.gente[1].c, "maximo", "essa pintura já tem dono"); l[1].diz({ t: "cor", c: "felix" }); await l[0].ate(m => m.t === "sala" && m.gente.some(q => q.id === g[0].id && q.c === "felix"), "a pintura de quem saiu está livre"); for (const q of l) q.ws.close();
});

test("quarenta salas por dia e por conta; apagar a conta leva esse registo", async () => {
  const c = await conta("Abre Muitas"); for (let j = 0; j < 40; j++) await cria(c.sessao, {}); assert.match((await cria(c.sessao, {}, 429)).erro, /muitas salas/); await cria((await conta("Outra Pessoa")).sessao, {});
  assert.deepEqual(bd("SELECT n FROM corridas ORDER BY n DESC LIMIT 1"), [{ n: 41 }]);
  assert.equal((await pede("DELETE", "conta", { senha: c.senha }, c.sessao)).s, 204); assert.equal(bd("SELECT n FROM corridas WHERE n > 40").length, 0);
});

/* Um aparelho sem ecrã (js/logic/aparelho.js), a conduzir à velocidade verdadeira. */
function conduz(l, arte) {
  const a = aparelho({ agora: () => performance.now(), envia: d => { if (l.ws.readyState === 1) l.ws.send(d); }, novas() {} }), anda = () => { const { R } = a; if (!R || !a.t0 || a.alvo() < 0) return; a.larga(); B.usa(a.cfg.pista); for (let f = Math.min(600, Math.floor(a.alvo()) - R.k); f > 0; f--) a.passo(a.eu.fim ? undefined : B.piloto(a.eu.c, arte)); R.avisos.length = 0; }, t = setInterval(anda, 16);
  l.bytes = b => a.bytes(b); l.ws.addEventListener("close", () => clearInterval(t)); l.ws.addEventListener("message", e => { if (typeof e.data !== "string" || e.data === ".") return; const m = JSON.parse(e.data); if (m.t === "corrida") { a.monta(m, l.id); l.diz({ t: "pronto", r: m.r }); } else if (m.t === "partida") a.partida(m); else if (m.t === "tabela") a.aplica(m); }); for (let k = 0; k < 5; k++) a.pergunta(); return a;
}
test("uma corrida inteira: a classificação é a mesma nos dois, e os pontos chegam uma vez à época de cada um", async () => {
  const contas = [await conta("Vai À Frente"), await conta("Vai Atrás")], s = await cria(contas[0].sessao, { pista: "tropico", voltas: 1, carros: 0 }), l = [await naSala(s.codigo, s), await naSala(s.codigo, await entra(s.codigo, "", 200, {}, contas[1].sessao))], a = l.map((q, j) => conduz(q, .97 - .05 * j)), minha = async c => (await pede("GET", "epoca", null, c.sessao)).d.gente.find(x => x.eu), escreve = () => pede("POST", "corrida", { acao: "conta", codigo: s.codigo });
  assert.equal((await escreve()).s, 204, "ainda não há nada para escrever"); await l[0].ate(m => m.t === "sala" && m.gente.length === 2); l[0].diz({ t: "comeca" }); const fim = await Promise.all(l.map(q => q.ate(m => m.t === "tabela" && m.fim, "o fim da corrida", 130e3))); assert.deepEqual(fim[1], fim[0]); assert.deepEqual(fim[0].l.map(q => [q[0], q[1], q[4] / 1000]), a.map(q => [q.eu.n, 1, Math.round(q.eu.fim * 1000) / 1000]), "com os tempos que cada um mediu");
  await Promise.all(l.map(q => q.ate(m => m.t === "sala" && m.epoca === 1, "há uma corrida por escrever"))); assert.deepEqual((await Promise.all(contas.map(minha))).map(x => x.pontos), [0, 0]); assert.deepEqual((await Promise.all([escreve(), escreve()])).map(r => r.s), [204, 204], "os dois telemóveis podem pedir ao mesmo tempo"); await l[1].ate(m => m.t === "sala" && m.r === 1 && m.fase === "sala" && m.epoca === 0, "já está escrita");
  assert.deepEqual((await Promise.all(contas.map(minha))).map(x => [x.pontos, x.corridas, x.mesa]), [[6, [6, 1, 1], null], [2, [2, 0, 1], null]]); assert.equal((await pede("DELETE", "conta", { senha: contas[1].senha }, contas[1].sessao)).s, 204); assert.deepEqual(bd("SELECT mesa < 0 AS corrida, mao, ganhou FROM partidas"), [{ corrida: 1, mao: 1, ganhou: 1 }], "apagar a conta leva as corridas dela"); for (const q of l) q.ws.close();
});

test("se sair uma versão nova do servidor a meio de uma corrida, a sala fica, sabe-se que essa corrida se perdeu e começa-se outra", async () => {
  const s = await cria((await conta("Renovado")).sessao, { voltas: 3, carros: 4 }), a = await entra(s.codigo, "Ana"), corre = (r, ...l) => { l[0].diz({ t: "comeca" }); return Promise.all(l.map(async q => { await q.ate(m => m.t === "corrida" && m.r === r, "a corrida " + r); q.diz({ t: "pronto", r }); await q.ate(m => m.t === "partida" && m.r === r, "a partida " + r); })); };
  const volta = async q => { for (let j = 0; j < 60; j++) { const l = liga(s.codigo, { b: q.bilhete }); try { await l.aberta; await l.ate(m => m.t === "sala"); return l; } catch (e) { await espera(500); } } assert.fail("o servidor não voltou"); };
  let l = [await naSala(s.codigo, s), await naSala(s.codigo, a)]; await corre(1, ...l); fs.appendFileSync(path.join(dir, "corridas/index.js"), "\n/* outra versão */\n"); for (const q of l) assert.ok(await q.fecho < 4000, "caem as ligações"); l = [await volta(s)]; assert.deepEqual([l[0].sala.fase, l[0].sala.gente.map(g => g.l)], ["sala", [1, 0]], "quem ainda não voltou está fora");
  l.push(await volta(a)); await Promise.all(l.map(q => q.ate(m => m.t === "perdida" && m.r === 1, "a notícia de que se perdeu"))); await corre(2, ...l); for (const q of l) q.ws.close();
});
