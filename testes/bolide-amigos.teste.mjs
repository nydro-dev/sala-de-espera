/* Bólide, as corridas com amigos no ecrã: abrir a sala, entrar pelo convite, correr ao mesmo tempo em dois telemóveis, e o que se vê quando alguém sai, é tirado ou fica sem rede.
   O servidor é a sala a sério (corridas/sala.js) do outro lado de ligações a fingir. Durante as corridas o tempo é o do teste: os relógios das páginas e o da sala andam ao mesmo passo, mais depressa do que o verdadeiro.
   A sala por dentro está em sala-corrida.teste.mjs, e a que corre na Cloudflare em corrida-amigos.teste.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bancada, guardado, ecras, cabeNoPainel, cabeNaCaixa } from "./ajuda-bolide.mjs";
import { HOJE } from "./ajuda.mjs";
import { Sala, TIQUE } from "../corridas/sala.js";
const { VERSAO } = globalThis.SalaLogica.rede, { nova, abre } = bancada(), CODIGO = "7KQ2M9X", CONTAS = { 7: "Rui", 8: "Vera" };
const conta = n => ({ online: { alcunha: CONTAS[n], sessao: String(n).repeat(43) } });

/* O servidor: uma sala, a porta dela (functions/api/corrida.js) e as ligações. */
function servidor() {
  let t = 0, parado = false, anda = false, marca = 0, n = 0; const agora = () => parado ? t : Date.now();
  const s = {
    sala: null, rede: true, ligacoes: [], versao: VERSAO, escritas: [], avaria: false, nova() { s.sala = new Sala({ agora, sorte: () => (n = (n * 16807 + 11) % 2147483647) / 2147483647, bilhete: () => "bilhete-" + ++n, guarda() {}, relogio(on) { anda = on; }, acorda(h) { marca = h; }, apaga() { s.sala = null; } }); }, get t() { return agora(); },
    async api(r) {
      const q = r.request(), u = new URL(q.url()), { sala } = s, j = (json, status = 200) => r.fulfill({ status, json }); if (!s.rede) return r.abort(); if (!u.pathname.endsWith("/corrida")) return j({ eu: "eu", dia: HOJE, amigos: [], pedidos: [], enviados: [], duelos: [], mesas: [] }); const existe = c => !!sala && sala.existe && c === CODIGO, fechou = () => j({ erro: "Esta corrida já fechou." }, 404);
      if (q.method() === "GET") return existe(u.searchParams.get("codigo")) ? j(sala.resumo()) : fechou(); const b = q.postDataJSON(), c = +((/Bearer (\d)/.exec(q.headers().authorization) || [])[1] || 0);
      if (b.acao === "criar") { if (!c) return j({ erro: "Entra na tua conta." }, 401); s.nova(); return j(s.sala.cria(CODIGO, { nome: CONTAS[c], conta: c, opc: b.opc })); }
      if (!existe(b.codigo)) return fechou(); if (b.acao === "conta") { const l = sala.porContar(0); s.escritas.push([b, !!q.headers().authorization, l.map(x => x.l)]); if (s.avaria) return j({ erro: "Não foi possível chegar à sala. Tenta outra vez." }, 503); if (l.length) sala.porContar(l.at(-1).r); return r.fulfill({ status: 204 }); }
      const o = sala.entra({ nome: CONTAS[c] || b.nome, conta: c, bilhete: b.bilhete }); return o.erro ? j({ erro: o.erro === "cheia" ? "A sala já está cheia: cabem dez pessoas." : "Já não podes entrar nesta sala." }, o.erro === "cheia" ? 409 : 403) : j(o);
    },
    liga: p => p.routeWebSocket(/\/api\/corrida\?codigo=/, ws => {
      if (!s.rede) return void ws.close({ code: 1011 }); const L = { id: 0, ws, envia(d) { ws.send(typeof d === "string" ? d : d instanceof Uint8Array ? Buffer.from(d) : JSON.stringify(d)); }, fecha(c) { ws.close({ code: c }); } }; s.ligacoes.push(L);
      ws.onMessage(m => { if (m === ".") return ws.send("."); if (!s.sala) return L.fecha(4004); if (typeof m !== "string") return L.id && s.sala.bytes(L, new Uint8Array(m)); const o = JSON.parse(m); if (L.id) return s.sala.texto(L, o); if (o.t !== "ola") return; if (o.v !== s.versao) return L.fecha(4006); if (!s.sala.liga(L, o.b)) L.fecha(4004); });
      ws.onClose(() => { if (s.sala) s.sala.desliga(L); });
    }),
    /* gente a fingir, para encher a sala: não conduz nem ouve */
    povoa(nomes) { for (const nome of nomes) s.sala.liga({ id: 0, envia() {}, fecha() {} }, s.sala.entra({ nome }).bilhete); s.sala.todos(); },
    /* uma sala aberta pela Vera, que manda nela: quem está na página é convidado */
    daVera(opc = {}) { s.nova(); const L = { id: 0, envia() {}, fecha() {} }; s.sala.liga(L, s.sala.cria(CODIGO, { nome: CONTAS[8], conta: 8, opc: { voltas: 1, ...opc } }).bilhete); return L; },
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
  const carro = () => s.sala.R.gente.find(k => k.quem.nome === "Ana"); await esconde(b, true); await s.anda(3000, a, b); assert.equal(carro().auto, true); const { prog } = carro(); await esconde(b, false); await s.anda(800, a, b); assert.equal((await como(b)).modo, "pausa"); assert.ok(carro().prog - prog < 90, "em oito décimos, o carro andou " + Math.round(carro().prog - prog) + " m"); assert.match(await b.locator(".bo-sub").textContent(), /A corrida não para/); assert.equal(carro().auto, false);
  await b.getByRole("button", { name: "Continuar" }).click(); await guia(b, .93); await s.anda(500, a, b); const z = await como(b); assert.equal(z.modo, "corre"); assert.ok(Math.hypot(z.x - carro().c.x, z.z - carro().c.z) < 9);
  /* uma imagem que demora (um aviso que cai, uma textura que chega) não deixa ninguém para trás: a seguinte já vai à hora dos outros */
  const atraso = p => p.evaluate(() => J().Z._.ap.alvo() - J().K.X.k); await Promise.all([s.anda(200, b), a.clock.fastForward(200)]); await s.anda(50, a, b); for (const p of [a, b]) assert.ok(Math.abs(await atraso(p)) < 2, "passos de atraso: " + await atraso(p));

  await s.ate(async () => (await como(a)).modo === "fim" && (await como(b)).modo === "fim", "a chegada", 120, a, b); await s.anda(3400, a, b); assert.match((await acoes(b))[0], /^À espera que Rui comece outra\.$/); assert.deepEqual(await acoes(a), ["Outra corrida", "Voltar à sala", "Partilhar"]); await s.ate(() => s.sala.fase === "sala", "o fim da corrida", 40, a, b); await s.anda(1000, a, b);
  const l = await classe(a); assert.deepEqual(await classe(b), l); assert.equal(l.length, 4); assert.match(l[0], /^1 .+ 1:\d\d\.\d{3}$/); assert.deepEqual(s.sala.d.gente.map(g => g.p).sort((p, q) => q - p), l.map((q, j) => /Rui|Ana/.test(q) ? [25, 18, 15, 12][j] : 0).filter(Boolean)); const primeiro = /Ana/.test(l.find(q => /Rui|Ana/.test(q))) ? "Ana" : "Rui", ultimo = primeiro === "Ana" ? "Rui" : "Ana";
  for (const p of [a, b]) { const M = await guardado(p, "bolide"); assert.deepEqual([M.corridas, M.melhor || null, await guardado(p, "bolide:volta"), (await guardado(p, "rank")) || null], [{}, null, null, null], "não conta para medalhas, ranking nem para as corridas contra o computador"); }
  assert.deepEqual(s.escritas, [[{ acao: "conta", codigo: CODIGO }, false, [[[7, primeiro === "Rui" ? 1 : 0]]]]], "quem manda pede ao site que escreva o resultado na época do mês, uma vez, sem dizer qual é");

  /* outra: quem ficou atrás parte à frente. A meio, quem manda sai, e a sala passa para quem fica. */
  await a.getByRole("button", { name: "Outra corrida" }).click(); await s.ate(async () => (await como(a)).modo === "partida" && (await como(b)).modo === "partida", "a segunda grelha", 20, a, b); assert.deepEqual((await como(b)).ordem.filter(q => /Rui|Ana/.test(q)), [ultimo, primeiro]);
  await s.ate(async () => (await como(a)).modo === "corre", "a segunda partida", 12, a, b); await s.anda(2000, a, b); await a.locator('[data-a="pausa"]').click(); await a.getByRole("button", { name: "Sair da sala" }).click(); await a.locator("dialog[open]").getByText("O computador fica com o teu carro até ao fim da corrida.").waitFor(); await a.locator("dialog[open]").getByRole("button", { name: "Sair", exact: true }).click(); await s.anda(500, a, b);
  assert.deepEqual(await acoes(a), ["Abrir uma sala", "Tenho um código", "Opções"]); assert.equal(await guardado(a, "bolide:sala"), null); assert.equal(s.sala.d.dono, s.sala.d.gente.find(g => g.n === "Ana").id); assert.equal((await como(b)).modo, "corre", "para a Ana a corrida continua"); assert.deepEqual([A.erros, Bb.erros], [[], []]);
});

const GENTE = ["Ana", "Zé Carlos", "Marta", "Tó", "Inês", "João Pedro", "Sofia", "Nuno", "Maria João"];
test("cabe tudo na sala: de uma a dez pessoas, em todos os ecrãs, com os carros de toda a gente à vista", async () => {
  const s = servidor(), { p, c, erros } = await abre({ api: s.api, antes: s.liga, parado: true, guardado: { ...conta(7), bolide: { pedais: 2, vezes: 5, tipo: "amigos" } } }), faltas = [], percorre = await ecras(p, c, faltas), quantos = n => p.waitForFunction(n => document.querySelectorAll(".bo-pessoa").length === n, n); await percorre("sem sala", cabeNoPainel);
  await p.getByRole("button", { name: "Abrir uma sala" }).click(); for (const n of [1, 2, 5, 7, 10]) { if (n > 1) s.povoa(GENTE.slice(s.sala.d.gente.length - 1, n - 1)); await quantos(n); await percorre(n + (n > 1 ? " pessoas" : " pessoa"), cabeNoPainel); }
  assert.deepEqual(faltas, []); assert.deepEqual(erros, []);
});

test("na sala: quem manda escolhe a corrida e tira quem quiser, cada um escolhe a sua pintura, e um nome esquisito é só um nome", async () => {
  const s = servidor(), { p, c, erros } = await abre({ api: s.api, antes: s.liga, parado: true, guardado: { ...conta(7), bolide: { pedais: 2, vezes: 5, tipo: "amigos" } } }), caixa = p.locator("dialog[open]"), faltas = [], percorre = await ecras(p, c, faltas), nomes = () => p.locator(".bo-pessoa b").allTextContents(), quantos = n => p.waitForFunction(n => document.querySelectorAll(".bo-pessoa").length === n, n);
  await p.getByRole("button", { name: "Abrir uma sala" }).click(); await quantos(1); s.povoa(["Ana", "<b>Zé</b>"]); await quantos(3); assert.deepEqual(await nomes(), ["Rui", "Ana", "<b>Zé</b>"]);
  /* a corrida: fica escolhida para todos, e para a próxima sala */
  await p.locator(".bo-acoes").getByRole("button", { name: "Corrida" }).click(); for (const [grupo, item] of [["Voltas", "5"], ["Carros na pista", "8"], ["Nível do computador", "Difícil"], ["De onde partimos", "Em último"]]) await caixa.locator(".field", { hasText: grupo }).getByText(item, { exact: true }).click(); await percorre("a corrida", cabeNaCaixa);
  await caixa.getByRole("button", { name: "Pronto" }).click(); assert.deepEqual(s.sala.d.opc, { pista: "barlavento", voltas: 5, nivel: "dificil", carros: 8, partida: "tras" }); assert.deepEqual((await guardado(p, "bolide")).sala, { voltas: 5, nivel: "dificil", carros: 8, partida: "tras" }); assert.equal(await p.locator(".bo-dados").textContent(), "5 voltas, 8 carros. O computador completa a grelha, no nível difícil.");
  /* a pintura: só as que estão livres */
  await p.locator(".bo-pessoa.eu").click(); assert.equal(await caixa.locator(".bo-pinturas button").count(), 10); assert.equal(await caixa.locator(".bo-pinturas button:disabled").count(), 2); assert.deepEqual(await caixa.locator(".bo-pinturas button:disabled small").allTextContents(), ["É de Ana", "É de <b>Zé</b>"]); await percorre("a pintura", cabeNaCaixa); const antes = s.sala.d.gente[0].c;
  await caixa.locator(".bo-pinturas button", { hasText: "Já a Seguir" }).click(); await caixa.waitFor({ state: "detached" }); await p.waitForFunction(() => J().Z.sala.gente[0].c !== "casa"); assert.notEqual(s.sala.d.gente[0].c, antes); await p.locator(".bo-pessoa.eu").click(); assert.match(await caixa.locator('[aria-checked="true"]').textContent(), /Já a SeguirÉ a tua/); await p.keyboard.press("Escape");
  /* tirar alguém pede confirmação */
  await p.locator(".bo-pessoa").nth(2).click(); assert.equal(await caixa.locator("#modal-title").textContent(), "Tirar <b>Zé</b> da sala?"); await percorre("tirar", cabeNaCaixa); await caixa.getByRole("button", { name: "Cancelar" }).click(); await p.locator(".bo-pessoa").nth(1).click(); await caixa.getByRole("button", { name: "Tirar", exact: true }).click(); await quantos(2); assert.deepEqual(s.sala.d.gente.map(g => g.n), ["Rui", "<b>Zé</b>"]);
  await p.locator(".bo-acoes").getByRole("button", { name: "Sair" }).click(); assert.match(await caixa.textContent(), /Se quiseres voltar, o código é 7KQ2M9X\./); await caixa.getByRole("button", { name: "Sair", exact: true }).click(); assert.deepEqual(await acoes(p), ["Abrir uma sala", "Tenho um código", "Opções"]); assert.deepEqual(faltas, []); assert.deepEqual(erros, []);
});

test("convites e surpresas: sala que já fechou, cheia ou a correr; aberta noutro sítio, sem rede, tirado da lista e app antiga", async () => {
  const s = servidor(), { p, c, erros } = await abre({ api: s.api, antes: s.liga, parado: true, guardado: { bolide: { pedais: 2, vezes: 5, tipo: "amigos" } } }), caixa = p.locator("dialog[open]"), faltas = [], percorre = await ecras(p, c, faltas), texto = p.locator(".bo-texto"), aviso = t => p.locator("#toasts, .toast").getByText(t).first().waitFor(), bilhete = async () => (await guardado(p, "bolide:sala")).b;
  const escreve = async t => { await p.getByRole("button", { name: "Tenho um código" }).click(); await p.locator("#bo-cod").fill(t); await caixa.getByRole("button", { name: "Seguinte" }).click(); };
  /* quem não tem conta não abre salas, mas entra nas dos outros */
  await p.getByRole("button", { name: "Abrir uma sala" }).click(); await caixa.getByText("Para abrir uma sala precisas de uma conta").waitFor(); await p.keyboard.press("Escape"); await escreve("ABC 1234"); await caixa.getByText("Não há nenhuma sala com este código.").waitFor(); await percorre("sem sala", cabeNaCaixa); await caixa.getByRole("button", { name: "Fechar" }).last().click();
  const H = s.daVera({ voltas: 10, pista: "linha" }); s.povoa(GENTE); await escreve("Olá! É o 7kq 2m9x, anda"); await caixa.getByText("Agora está cheia: cabem dez pessoas.").waitFor(); assert.equal(await p.locator("#bo-quem").count(), 0); await percorre("cheia", cabeNaCaixa);
  s.sala.texto(H, { t: "tira", id: s.sala.d.gente[9].id }); await caixa.getByRole("button", { name: "Tentar outra vez" }).click(); await caixa.getByText("Também já lá estão Ana, Zé Carlos, Marta e mais 5.").waitFor(); assert.match(await caixa.textContent(), /Vera tem uma sala aberta no Bólide\. A corrida é na Linha, com 10 voltas\./); await percorre("convite", cabeNaCaixa);
  await p.locator("#bo-quem").fill("Rita"); await caixa.getByRole("button", { name: "Entrar" }).click(); await p.locator(".bo-pessoa.eu").getByText("Rita").waitFor(); assert.deepEqual(await acoes(p), ["À espera que Vera comece.", "Opções", "Sair"]); assert.equal((await guardado(p, "settings")).name, "Rita", "da próxima já não se pergunta");
  /* o mesmo lugar aberto noutro telemóvel: aqui para-se, e pode voltar-se */
  s.sala.liga({ id: 0, envia() {}, fecha() {} }, await bilhete()); await texto.getByText("Esta sala ficou aberta noutro sítio, com o teu lugar.").waitFor(); assert.deepEqual(await acoes(p), ["Continuar aqui", "Opções", "Sair"]); await percorre("noutro sítio", cabeNoPainel); await p.getByRole("button", { name: "Continuar aqui" }).click(); await p.locator(".bo-convite").waitFor(); assert.equal(s.sala.d.gente.length, 10);
  /* sem rede tenta sozinho, e volta ao mesmo lugar */
  s.rede = false; s.ligacoes.at(-1).ws.close({ code: 1011 }); await p.locator(".bo-espera.mau").getByText("Sem ligação. A tentar outra vez…").waitFor(); await percorre("sem rede", cabeNoPainel); s.rede = true; await p.locator(".bo-espera").getByText("À espera que Vera comece.").waitFor(); assert.equal(s.sala.d.gente.length, 10);
  s.sala.texto(H, { t: "tira", id: s.sala.d.gente[9].id }); await aviso("Quem manda na sala tirou-te da lista."); assert.deepEqual(await acoes(p), ["Abrir uma sala", "Tenho um código", "Opções"]); assert.equal(await guardado(p, "bolide:sala"), null);
  /* a correr: entra-se na próxima. Se entretanto a sala fecha, diz-se; e uma app antiga não corre com as novas. */
  const V = s.daVera(); s.povoa(["Ana"]); s.sala.texto(V, { t: "comeca" }); await escreve(CODIGO); await caixa.getByText("Estão a correr. Vês o fim desta corrida e entras na próxima.").waitFor(); await percorre("a correr", cabeNaCaixa); await caixa.getByRole("button", { name: "Entrar" }).click(); await p.locator(".bo-espera").getByText("A preparar a corrida…").waitFor();
  s.sala = null; s.ligacoes.at(-1).ws.close({ code: 4004 }); await aviso("Esta sala já fechou."); assert.deepEqual(await acoes(p), ["Abrir uma sala", "Tenho um código", "Opções"]); s.daVera(); s.versao = VERSAO + 1; await escreve(CODIGO); await caixa.getByRole("button", { name: "Entrar" }).click(); await texto.getByText("Há uma versão nova da app. Fecha-a e volta a abri-la para correres com amigos.").waitFor(); assert.deepEqual(await acoes(p), ["Opções", "Sair"]); await percorre("app antiga", cabeNoPainel);
  assert.deepEqual(faltas, []); assert.deepEqual(erros.filter(e => !/Failed to load resource/.test(e)), []); /* esses são os 404 e a falta de rede de propósito */
});

test("a mesma conta em dois aparelhos: ou corre aqui outra pessoa, com outro nome, ou se passa o lugar para aqui", async () => {
  const s = servidor(), { p, c, erros } = await abre({ api: s.api, antes: s.liga, parado: true, guardado: { ...conta(8), bolide: { pedais: 2, vezes: 5, tipo: "amigos" } } }), caixa = p.locator("dialog[open]"), faltas = [], percorre = await ecras(p, c, faltas), gente = () => s.sala.d.gente.map(g => [g.n, g.conta]);
  const convite = async (texto = "Se neste vai correr outra pessoa, escreve o nome dela.") => { await p.getByRole("button", { name: "Tenho um código" }).click(); await p.locator("#bo-cod").fill(CODIGO); await caixa.getByRole("button", { name: "Seguinte" }).click(); await caixa.getByText("A tua conta já está nesta sala, noutro aparelho. " + texto).waitFor(); };
  const H = s.daVera(); await convite(); await percorre("a mesma conta", cabeNaCaixa); await caixa.getByRole("button", { name: "Entrar" }).click(); assert.equal(await caixa.locator(".msg").textContent(), "Escreve um nome, ou passa o teu lugar para aqui.");
  await p.locator("#bo-quem").fill("Avó"); await caixa.getByRole("button", { name: "Entrar" }).click(); await p.locator(".bo-pessoa.eu").getByText("Avó").waitFor(); assert.deepEqual(gente(), [["Vera", 8], ["Avó", 0]]); assert.ok(H.id, "a Vera continua no outro aparelho"); assert.equal((await guardado(p, "settings")).name || "", "", "o nome deste aparelho não muda");
  /* depois de muito tempo fora o lugar perde-se: volta-se a pedir um, e continua a não ser o da Vera */
  s.sala.d.gente.pop(); s.ligacoes.at(-1).ws.close({ code: 1011 }); await p.waitForFunction(() => J().Z.sala && J().Z.sala.gente.length === 2 && J().Z.sala.eu === 3); await p.evaluate(async c => (await import("/js/bolide/convite.js")).entra(c, "Vera"), CODIGO); assert.deepEqual(gente(), [["Vera", 8], ["Avó", 0]]); assert.equal((await guardado(p, "bolide:sala")).nome, "Avó"); assert.ok(H.id);
  await p.locator(".bo-acoes").getByRole("button", { name: "Sair" }).click(); await caixa.getByRole("button", { name: "Sair", exact: true }).click(); await convite(); await caixa.getByRole("button", { name: "Passar para aqui" }).click(); await p.locator(".bo-pessoa.eu").getByText("Vera").waitFor(); assert.deepEqual(gente(), [["Vera", 8]]); assert.equal(H.id, 0, "no outro aparelho fica o aviso");
  /* na sala cheia já não cabe outra pessoa, mas o lugar continua a ser de quem é */
  await p.locator(".bo-acoes").getByRole("button", { name: "Sair" }).click(); await caixa.getByRole("button", { name: "Sair", exact: true }).click(); s.daVera(); s.povoa(GENTE); await convite("Está cheia, mas podes passar o teu lugar para aqui."); await percorre("a mesma conta, sala cheia", cabeNaCaixa); assert.equal(await p.locator("#bo-quem").count(), 0); await caixa.getByRole("button", { name: "Passar para aqui" }).click(); await p.locator(".bo-pessoa.eu").getByText("Vera").waitFor(); assert.equal(s.sala.d.gente.length, 10);
  /* e pelo link, no navegador: aqui já se está na app certa, não é preciso falar da outra */
  await p.locator(".bo-acoes").getByRole("button", { name: "Sair" }).click(); await caixa.getByRole("button", { name: "Sair", exact: true }).click(); s.daVera(); await p.evaluate(c => { location.hash = "#/corrida/" + c; }, CODIGO); await caixa.getByText("A tua conta já está nesta sala").waitFor(); assert.deepEqual(await caixa.locator(".modal-foot button").allTextContents(), ["Passar para aqui", "Entrar"]);
  assert.deepEqual(faltas, []); assert.deepEqual(erros, []);
});

test("para a época do mês, quem manda na sala avisa logo o site; se não o fizer, avisa outro telemóvel, e volta a tentar se falhar", async () => {
  const s = servidor(), H = s.daVera(), eu = s.sala.entra({ nome: "Rui", conta: 7 }), { p, erros } = await abre({ api: s.api, antes: s.liga, guardado: { ...conta(7), "bolide:sala": { codigo: CODIGO, b: eu.bilhete, nome: "Rui", em: Date.parse(HOJE + "T10:00:00Z") }, bolide: { pedais: 2, vezes: 5, tipo: "amigos" } } }), acabou = async r => { s.sala.d.epoca.push({ r, em: 0, l: [[7, 1]] }); s.sala.todos(); await p.waitForFunction(n => J().Z.sala.epoca === n, s.sala.d.epoca.length); }, pedidos = async (ms, n) => { await s.anda(ms, p); await p.waitForTimeout(150); assert.equal(s.escritas.length, n); };
  await p.locator(".bo-pessoa.eu").getByText("Rui").waitFor(); await s.para(p); for (let j = 0; j < 3; j++) s.sala.todos(); await pedidos(6000, 0);
  await acabou(1); await pedidos(1800, 0); for (let j = 0; j < 3; j++) s.sala.todos(); await pedidos(3400, 1); assert.equal(s.sala.d.epoca.length, 0); await pedidos(6000, 1);
  s.avaria = true; await acabou(2); await pedidos(5200, 2); assert.equal(s.sala.d.epoca.length, 1); s.avaria = false; s.sala.todos(); await pedidos(5200, 3); assert.equal(s.sala.d.epoca.length, 0);
  s.sala.texto(H, { t: "sai" }); await p.waitForFunction(() => J().Z.sala.dono === J().Z.sala.eu); await acabou(3); await pedidos(100, 4); await pedidos(6000, 4); assert.deepEqual(erros.filter(e => !/503/.test(e)), []);
});

test("o ecrã não se apaga enquanto se espera pelos amigos, e só até se sair", async () => {
  /* A licença para o manter aceso, a fingir, demora o seu tempo a chegar. Cada uma que se peça e não se devolva deixa o ecrã aceso para sempre. */
  const licencas = p => p.addInitScript(() => { const l = window.licencas = new Set(); navigator.wakeLock.request = () => new Promise(f => setTimeout(() => { const q = new EventTarget(); q.release = async () => { if (l.delete(q)) q.dispatchEvent(new Event("release")); }; l.add(q); f(q); }, 80)); });
  const s = servidor(), { p, erros } = await abre({ api: s.api, antes: async p => { await licencas(p); await s.liga(p); }, guardado: { ...conta(7), bolide: { pedais: 2, vezes: 5, tipo: "amigos" } } }), quantas = async n => { await p.waitForTimeout(400); assert.equal(await p.evaluate(() => licencas.size), n); };
  await quantas(0); await p.getByRole("button", { name: "Abrir uma sala" }).click(); await p.locator(".bo-convite").waitFor(); for (let j = 0; j < 5; j++) s.sala.todos(); await quantas(1);
  await p.locator('.bo-modos [data-a="tempo"]').click(); await quantas(0); await p.locator('.bo-modos [data-a="amigos"]').click(); for (let j = 0; j < 5; j++) s.sala.todos(); await quantas(1);
  await esconde(p, true); await p.evaluate(() => licencas.forEach(q => q.release())); await quantas(0); await esconde(p, false); await quantas(1); /* escondida a app, o telemóvel fica com ela */
  await p.evaluate(() => { location.hash = "#/"; }); await p.locator(".bo").waitFor({ state: "detached" }); await quantas(0); assert.deepEqual(erros, []);
});

test("a corrida pode começar sem se ter tocado em nada: o som e a inclinação ligam-se ao primeiro toque", async () => {
  /* como no iPhone: fora de um toque ou de uma tecla, o navegador não deixa haver som nem usar a inclinação */
  const preso = p => p.addInitScript(() => { const A = AudioContext, { resume } = A.prototype, nao = () => Promise.reject(new DOMException("é preciso um toque", "NotAllowedError")); let toque = false; for (const n of ["touchend", "pointerup", "keydown"]) addEventListener(n, () => { toque = true; setTimeout(() => { toque = false; }, 0); }, true);
    A.prototype.resume = function () { return toque ? resume.call(this) : nao(); }; window.AudioContext = class extends A { constructor() { super(); if (!toque) this.suspend(); } }; window.perguntas = 0; DeviceOrientationEvent.requestPermission = () => toque ? (window.perguntas++, new Promise(f => setTimeout(() => f("granted"), 100))) : nao(); });
  const s = servidor(), H = s.daVera(), b = s.sala.entra({ nome: "Rui", conta: 7 }).bilhete, { p, erros } = await abre({ api: s.api, antes: async p => { await preso(p); await s.liga(p); }, guardado: { ...conta(7), settings: { sala3d: "nao", sound: true }, "bolide:sala": { codigo: CODIGO, b, nome: "Rui", em: Date.parse(HOJE + "T10:00:00Z") }, bolide: { opc: { volante: "inclinar" }, vezes: 5, tipo: "amigos" } } });
  const som = q => p.waitForFunction(q => Sala.audio().state === q, q, { timeout: 5000 }), volante = () => p.evaluate(() => { dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: 0, gamma: 24 })); return [J().opc.volante, J().pede().vol > .2]; });
  await p.locator(".bo-pessoa.eu").getByText("Rui").waitFor(); s.sala.texto(H, { t: "comeca" }); await p.locator('.bo[data-modo="partida"]').waitFor({ timeout: 60000 }); await som("suspended"); assert.deepEqual(await volante(), ["inclinar", false]);
  await p.touchscreen.tap(180, 300); await som("running"); await p.waitForTimeout(250); assert.deepEqual(await volante(), ["inclinar", true]); assert.equal(await p.evaluate(() => perguntas), 1, "pergunta-se uma vez só");
  await p.evaluate(() => Sala.audio().suspend()); await som("suspended"); await p.keyboard.press("ArrowUp"); await som("running"); assert.deepEqual(erros, []);
});

test("cabe tudo na corrida com amigos: a pausa e o resultado, em todos os ecrãs, a mandar e à espera", async () => {
  const s = servidor(), { p, c, erros } = await abre({ api: s.api, antes: s.liga, parado: true, guardado: { ...conta(7), bolide: { pedais: 2, vezes: 5, tipo: "amigos", sala: { voltas: 1, carros: 10, nivel: "facil", partida: "frente" } } } }), faltas = [], percorre = await ecras(p, c, faltas, () => s.anda(150, p)), poe = (q, t) => p.locator(q).evaluate((n, t) => { n.textContent = t; }, t);
  await p.getByRole("button", { name: "Abrir uma sala" }).click(); await p.locator(".bo-convite").waitFor(); s.povoa(GENTE); await p.waitForFunction(() => document.querySelectorAll(".bo-pessoa").length === 10); await s.para(p); await p.getByRole("button", { name: "Começar" }).click(); await s.ate(async () => (await como(p)).modo === "corre", "a partida, sem esperar por quem não está", 40, p);
  await p.locator('[data-a="pausa"]').click(); assert.deepEqual(await acoes(p), ["Continuar", "Opções", "Sair da sala"]); await percorre("pausa", cabeNoPainel); await p.getByRole("button", { name: "Continuar" }).click(); await guia(p, .95); await s.ate(async () => (await como(p)).modo === "fim", "a chegada", 200, p); await s.anda(3600, p); assert.deepEqual(await acoes(p), ["Outra corrida", "Voltar à sala", "Partilhar"]); await poe(".bo-capa h3", "10.º lugar"); await percorre("resultado de quem manda", cabeNoPainel);
  await p.evaluate(() => { const n = document.querySelector(".bo-acoes"), t = document.createElement("p"); n.firstChild.remove(); t.className = "bo-espera"; t.textContent = "Ainda a correr: Maria João e Zé Carlos."; n.prepend(t); }); await percorre("resultado à espera", cabeNoPainel); assert.deepEqual(faltas, []); assert.deepEqual(erros, []);
});

test("quem está a treinar noutra pista é chamado para a corrida, e ao sair dela volta tudo ao que era", async () => {
  const s = servidor(), volta = { medalha: "Bronze", melhor: { ms: 86543, parciais: [27000, 55000] } }, { p, erros } = await abre({ api: s.api, antes: s.liga, guardado: { ...conta(7), bolide: { pedais: 2, vezes: 5, tipo: "amigos", pistas: { linha: volta } } } }), H = s.daVera(), modo = m => p.locator(`.bo[data-modo="${m}"]`).waitFor({ timeout: 60000 }), pista = () => p.evaluate(() => J().P.id);
  await p.getByRole("button", { name: "Tenho um código" }).click(); await p.locator("#bo-cod").fill(CODIGO); await p.keyboard.press("Enter"); await p.locator("dialog[open]").getByRole("button", { name: "Entrar" }).click(); await p.locator(".bo-pessoa.eu").getByText("Rui").waitFor();
  await p.locator('.bo-modos [data-a="tempo"]').click(); await p.locator('[data-pista="linha"]').click(); await p.waitForFunction(() => J().P.id === "linha" && !J().aCarregar, null, { timeout: 60000 }); await p.locator(".bo-acoes .primary").click(); await modo("corre"); assert.equal(await p.locator(".bo").getAttribute("data-tipo"), "tempo");
  s.povoa(["Ana"]); await p.getByText("Ana entrou na sala do Bólide.").waitFor(); s.sala.texto(H, { t: "comeca" }); await p.getByText("A corrida com os teus amigos vai começar.").waitFor(); await modo("partida"); assert.equal(await pista(), "barlavento"); const q = await como(p); assert.deepEqual(q.carros.map(k => k[0]).filter(n => /Vera|Rui|Ana/.test(n)).sort(), ["Ana", "Rui", "Vera"]);
  await p.locator('[data-a="pausa"]').click(); await p.getByRole("button", { name: "Sair da sala" }).click(); await p.locator("dialog[open]").getByRole("button", { name: "Sair", exact: true }).click(); await modo("menu"); assert.deepEqual(await acoes(p), ["Abrir uma sala", "Tenho um código", "Opções"]);
  await p.locator('.bo-modos [data-a="tempo"]').click(); await p.locator('[data-pista="linha"]').click(); await p.waitForFunction(() => J().P.id === "linha", null, { timeout: 60000 }); const M = await guardado(p, "bolide"); assert.deepEqual(M.pistas.linha.melhor, volta.melhor); assert.deepEqual([M.melhor || null, await guardado(p, "bolide:volta:linha"), (await guardado(p, "rank")) || null], [null, null, null]); assert.deepEqual(erros, []);
});
