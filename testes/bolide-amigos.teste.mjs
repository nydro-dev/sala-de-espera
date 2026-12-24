/* Bólide, as corridas com amigos no ecrã: abrir a sala, entrar pelo convite, correr ao mesmo tempo em dois telemóveis, e o que se vê quando alguém sai, é tirado ou fica sem rede.
   O servidor é a sala a sério (corridas/sala.js) do outro lado de ligações a fingir. Durante as corridas o tempo é o do teste: os relógios das páginas e o da sala andam ao mesmo passo, mais depressa do que o verdadeiro.
   A sala por dentro está em sala-corrida.teste.mjs, e a que corre na Cloudflare em corrida-amigos.teste.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bancada, guardado, ecras, cabeNoPainel } from "./ajuda-bolide.mjs";
import { HOJE } from "./ajuda.mjs";
import { Sala, TIQUE } from "../corridas/sala.js";
const { VERSAO } = globalThis.SalaLogica.rede, { nova, abre } = bancada(), CODIGO = "7KQ2M9X", CONTAS = { 7: "Rui", 8: "Vera" };
const conta = n => ({ online: { alcunha: CONTAS[n], sessao: String(n).repeat(43) } });

/* O servidor: uma sala, a porta dela (functions/api/corrida.js) e as ligações. */
function servidor() {
  let t = 0, parado = false, anda = false, marca = 0, n = 0; const agora = () => parado ? t : Date.now();
  const s = {
    sala: null, rede: true, ligacoes: [], versao: VERSAO, nova() { s.sala = new Sala({ agora, sorte: () => (n = (n * 16807 + 11) % 2147483647) / 2147483647, bilhete: () => "bilhete-" + ++n, guarda() {}, relogio(on) { anda = on; }, acorda(h) { marca = h; }, apaga() { s.sala = null; } }); }, get t() { return agora(); },
    async api(r) {
      const q = r.request(), u = new URL(q.url()), { sala } = s, j = (json, status = 200) => r.fulfill({ status, json }); if (!s.rede) return r.abort(); if (!u.pathname.endsWith("/corrida")) return j({ eu: "eu", dia: HOJE, amigos: [], pedidos: [], enviados: [], duelos: [], mesas: [] }); const existe = c => !!sala && sala.existe && c === CODIGO, fechou = () => j({ erro: "Esta corrida já fechou." }, 404);
      if (q.method() === "GET") return existe(u.searchParams.get("codigo")) ? j(sala.resumo()) : fechou(); const b = q.postDataJSON(), c = +((/Bearer (\d)/.exec(q.headers().authorization) || [])[1] || 0);
      if (b.acao === "criar") { if (!c) return j({ erro: "Entra na tua conta." }, 401); s.nova(); return j(s.sala.cria(CODIGO, { nome: CONTAS[c], conta: c, opc: b.opc })); }
      if (!existe(b.codigo)) return fechou(); const o = sala.entra({ nome: CONTAS[c] || b.nome, conta: c, bilhete: b.bilhete }); return o.erro ? j({ erro: o.erro === "cheia" ? "A sala já está cheia: cabem dez pessoas." : "Já não podes entrar nesta sala." }, o.erro === "cheia" ? 409 : 403) : j(o);
    },
    liga: p => p.routeWebSocket(/\/api\/corrida\?codigo=/, ws => {
      if (!s.rede) return void ws.close({ code: 1011 }); const L = { id: 0, ws, envia(d) { ws.send(typeof d === "string" ? d : d instanceof Uint8Array ? Buffer.from(d) : JSON.stringify(d)); }, fecha(c) { ws.close({ code: c }); } }; s.ligacoes.push(L);
      ws.onMessage(m => { if (m === ".") return ws.send("."); if (!s.sala) return L.fecha(4004); if (typeof m !== "string") return L.id && s.sala.bytes(L, new Uint8Array(m)); const o = JSON.parse(m); if (L.id) return s.sala.texto(L, o); if (o.t !== "ola") return; if (o.v !== s.versao) return L.fecha(4006); if (!s.sala.liga(L, o.b)) L.fecha(4004); });
      ws.onClose(() => { if (s.sala) s.sala.desliga(L); });
    }),
    /* gente a fingir, para encher a sala: não conduz nem ouve */
    povoa(nomes) { for (const nome of nomes) s.sala.liga({ id: 0, envia() {}, fecha() {} }, s.sala.entra({ nome }).bilhete); },
    /* Daqui para a frente só o teste faz andar o tempo. */
    async para(...l) { t = Date.now(); parado = true; for (const p of l) { await p.clock.pauseAt(new Date(HOJE + "T12:00:00Z")); await p.evaluate(() => J().Z._.ap.horas.esquece()); } },
    async anda(ms, ...l) { for (const fim = t + ms; t < fim;) { const passo = 50; for (let q = 0; q < passo; q += TIQUE) { t += Math.min(TIQUE, passo - q); if (anda) s.sala.tique(); } if (marca && t >= marca) { marca = 0; s.sala.acordou(); } await Promise.all(l.map(p => p.clock.runFor(passo))); } },
    async ate(f, que, seg, ...l) { for (let k = 0; k < seg * 5; k++) { if (await f()) return; await s.anda(200, ...l); } assert.fail("passaram " + seg + " s sem acontecer: " + que); }
  }; return s;
}
const como = p => p.evaluate(() => { const { modo, K, Z, C } = J(), X = K.X, { ap } = Z._; return { modo, luzes: K.luzes, t: X && X.t, x: C.x, z: C.z, auto: !!ap.eu && ap.eu.auto, fim: ap.eu && ap.eu.fim, carros: X && X.carros.map(k => [k.nome, k.c.x, k.c.z]), ordem: X && X.ordem.map(k => k.nome) }; });
const acoes = p => p.locator(".bo-acoes").evaluate(n => [...n.children].map(b => b.textContent + (b.disabled ? " (não)" : ""))), classe = p => p.locator(".bo-classe li").evaluateAll(l => l.map(n => [...n.children].map(x => x.textContent).filter(Boolean).join(" ")));
const jota = p => p.evaluate(() => { window.J = () => Sala.gameById("bolide").jogo()._; }), guia = (p, arte) => p.evaluate(a => { const { s } = J(); s._d = s._d || s.desenha; s.desenha = () => {}; J().avanca(0, a); }, arte);
const esconde = (p, h) => p.evaluate(h => { for (const [k, v] of [["hidden", h], ["visibilityState", h ? "hidden" : "visible"]]) Object.defineProperty(document, k, { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, h);

test("dois telemóveis: abre-se a sala, entra-se pelo convite, corre-se ao mesmo tempo e o resultado é igual nos dois", async () => {
  const s = servidor(), A = await abre({ api: s.api, antes: s.liga, guardado: { ...conta(7), bolide: { pedais: 2, vezes: 5, tipo: "amigos", sala: { voltas: 1, carros: 4, nivel: "facil", partida: "frente" } } } }), a = A.p; assert.equal(await a.locator(".bo").getAttribute("data-tipo"), "amigos", "reabre onde se esteve");
  await a.getByRole("button", { name: "Abrir uma sala" }).click(); assert.equal(await a.locator(".bo-convite b").textContent(), "7KQ 2M9X"); assert.deepEqual(await acoes(a), ["Convida os teus amigos: basta-lhes o link. Se fores treinando no contra-relógio, avisamos-te quando chegarem.", "Corrida", "Opções", "Sair"]);
  /* a Ana abre o link: não tem conta, só precisa de um nome */
  const Bb = await nova({ api: s.api, antes: s.liga, caminho: "#/corrida/" + CODIGO.toLowerCase(), guardado: { "seenHelp:bolide": true, bolide: { pedais: 2, vezes: 5 } } }), b = Bb.p, dialogo = b.locator("dialog[open]"); await dialogo.getByText("Rui tem uma sala aberta no Bólide. A corrida é no Barlavento, com uma volta.").waitFor();
  await b.getByRole("button", { name: "Entrar" }).click(); assert.equal(await dialogo.locator(".msg").textContent(), "Escreve o teu nome."); await b.locator("#bo-quem").fill("Ana"); await jota(b); await b.locator("#bo-quem").press("Enter"); await b.locator(".bo-pessoa").nth(1).waitFor({ timeout: 90000 });
  for (const p of [a, b]) assert.deepEqual(await p.locator(".bo-pessoa b").allTextContents(), ["Rui", "Ana"]); assert.deepEqual(await acoes(a), ["Começar", "Corrida", "Opções", "Sair"]); assert.deepEqual(await acoes(b), ["À espera que Rui comece.", "Opções", "Sair"]); assert.equal(await b.locator('[data-pista="linha"]').isDisabled(), true, "a pista escolhe-a quem manda");
  assert.equal(await a.locator(".bo-dados").textContent(), "Uma volta, 4 carros. O computador completa a grelha, no nível fácil.");

  await s.para(a, b); await a.getByRole("button", { name: "Começar" }).click(); await s.ate(async () => (await como(a)).modo === "partida" && (await como(b)).modo === "partida", "a grelha", 20, a, b); let partiu = -1, visto = 0;
  await s.ate(async () => { const [x, y] = [await como(a), await como(b)]; assert.ok(Math.abs(x.luzes - y.luzes) < 2, "as luzes acendem ao mesmo tempo"); visto = Math.max(visto, x.luzes); if (x.modo === "corre" && y.modo === "corre") partiu = Math.abs(x.t - y.t); return partiu >= 0; }, "a partida", 12, a, b); assert.equal(visto, 5); assert.ok(partiu < .12, "partem à mesma hora: " + partiu);
  await guia(a, .88); await guia(b, .93); await s.anda(20e3, a, b); const [x, y] = [await como(a), await como(b)], ve = (q, nome) => q.carros.find(k => k[0] === nome); assert.deepEqual(x.ordem, y.ordem); assert.ok(x.t > 19 && Math.abs(x.t - y.t) < .12);
  for (const [q, nome, r] of [[x, "Ana", y], [y, "Rui", x]]) { const [, vx, vz] = ve(q, nome), d = Math.hypot(vx - r.x, vz - r.z); assert.ok(d < 9, `${nome} está a ${d.toFixed(1)} m de onde o outro telemóvel o vê`); }

  /* a Ana vai ver uma mensagem: o computador conduz por ela, e ela volta ao volante onde o carro ia */
  const carro = () => s.sala.R.gente.find(k => k.quem.nome === "Ana"); await esconde(b, true); await s.anda(3000, a, b); assert.equal(carro().auto, true); await esconde(b, false); await s.anda(800, a, b); assert.equal((await como(b)).modo, "pausa"); assert.match(await b.locator(".bo-dados").textContent(), /A corrida não para/); assert.equal(carro().auto, false);
  await b.getByRole("button", { name: "Continuar" }).click(); await guia(b, .93); await s.anda(500, a, b); const z = await como(b); assert.equal(z.modo, "corre"); assert.ok(Math.hypot(z.x - carro().c.x, z.z - carro().c.z) < 9);

  await s.ate(async () => (await como(a)).modo === "fim" && (await como(b)).modo === "fim", "a chegada", 120, a, b); await s.anda(3400, a, b); assert.match((await acoes(b))[0], /^À espera que Rui comece outra\.$/); assert.deepEqual(await acoes(a), ["Outra corrida", "Voltar à sala", "Partilhar"]); await s.ate(() => s.sala.fase === "sala", "o fim da corrida", 40, a, b); await s.anda(1000, a, b);
  const l = await classe(a); assert.deepEqual(await classe(b), l); assert.equal(l.length, 4); assert.match(l[0], /^1 .+ 1:\d\d\.\d{3}$/); assert.deepEqual(s.sala.d.gente.map(g => g.p).sort((p, q) => q - p), l.map((q, j) => /Rui|Ana/.test(q) ? [25, 18, 15, 12][j] : 0).filter(Boolean)); const primeiro = /Ana/.test(l.find(q => /Rui|Ana/.test(q))) ? "Ana" : "Rui", ultimo = primeiro === "Ana" ? "Rui" : "Ana";
  for (const p of [a, b]) { const M = await guardado(p, "bolide"); assert.deepEqual([M.corridas, M.melhor || null, await guardado(p, "bolide:volta"), (await guardado(p, "rank")) || null], [{}, null, null, null], "não conta para medalhas, ranking nem para as corridas contra o computador"); }

  /* outra: quem ficou atrás parte à frente. A meio, quem manda sai, e a sala passa para quem fica. */
  await a.getByRole("button", { name: "Outra corrida" }).click(); await s.ate(async () => (await como(a)).modo === "partida" && (await como(b)).modo === "partida", "a segunda grelha", 20, a, b); assert.deepEqual((await como(b)).ordem.filter(q => /Rui|Ana/.test(q)), [ultimo, primeiro]);
  await s.ate(async () => (await como(a)).modo === "corre", "a segunda partida", 12, a, b); await s.anda(2000, a, b); await a.locator('[data-a="pausa"]').click(); await a.getByRole("button", { name: "Sair da sala" }).click(); await a.locator("dialog[open]").getByText("O computador fica com o teu carro até ao fim da corrida.").waitFor(); await a.locator("dialog[open]").getByRole("button", { name: "Sair", exact: true }).click(); await s.anda(500, a, b);
  assert.deepEqual(await acoes(a), ["Abrir uma sala", "Tenho um código", "Opções"]); assert.equal(await guardado(a, "bolide:sala"), null); assert.equal(s.sala.d.dono, s.sala.d.gente.find(g => g.n === "Ana").id); assert.equal((await como(b)).modo, "corre", "para a Ana a corrida continua"); assert.deepEqual([A.erros, Bb.erros], [[], []]);
});

const GENTE = ["Ana", "Zé Carlos", "Marta", "Tó", "Inês", "João Pedro", "Sofia", "Nuno", "Maria João"];
test("cabe tudo na sala: de uma a dez pessoas, em todos os ecrãs, com os carros de toda a gente à vista", async () => {
  const s = servidor(), { p, c, erros } = await abre({ api: s.api, antes: s.liga, parado: true, guardado: { ...conta(7), bolide: { pedais: 2, vezes: 5, tipo: "amigos" } } }), faltas = [], percorre = await ecras(p, c, faltas), quantos = n => p.waitForFunction(n => document.querySelectorAll(".bo-pessoa").length === n, n); await percorre("sem sala", cabeNoPainel);
  await p.getByRole("button", { name: "Abrir uma sala" }).click(); for (const n of [1, 2, 5, 7, 10]) { if (n > 1) s.povoa(GENTE.slice(s.sala.d.gente.length - 1, n - 1)); s.sala.todos(); await quantos(n); await percorre(n + (n > 1 ? " pessoas" : " pessoa"), cabeNoPainel); }
  assert.deepEqual(faltas, []); assert.deepEqual(erros, []);
});
