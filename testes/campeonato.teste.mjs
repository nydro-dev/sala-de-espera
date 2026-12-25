/* Bólide, o campeonato contra o computador: as regras (sem ecrã) e os ecrãs, da escolha à taça. As corridas em si estão em corrida.teste.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bancada, guardado, ecras, cabeNoPainel, avanca, acaba, semPintar } from "./ajuda-bolide.mjs";
import "../js/data/circuito-barlavento.js";
import "../js/data/circuito-linha.js";
import "../js/data/circuito-planalto.js";
import "../js/logic/bolide.js";
import "../js/logic/corrida.js";
import "../js/logic/campeonato.js";
const B = globalThis.SalaLogica.bolide, LC = globalThis.SalaLogica.corrida, CP = globalThis.SalaLogica.campeonato, N = CP.QUEM.length, { abre } = bancada();

/* ---------- Sem ecrã ---------- */
/* A sorte dos testes, sempre a mesma; e ordens de chegada tiradas dela. */
let sem = 7; const sorte = n => { sem = sem * 16807 % 2147483647; return Math.floor(sem / 2147483647 * n); }, baralha = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = sorte(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const TODOS = "0123456789", qualquer = () => baralha([...TODOS]).join(""), eu = (r, t = CP.tabela(r)) => t.find(q => q.id === "eu");
/* Uma ordem de chegada com quem se quiser em certos lugares ({ 0: 3 }: quem joga em 3.º) e os outros à sorte nos que sobram. */
function com(o) { const l = Array(N).fill(null), resto = baralha([...TODOS].filter(d => !(d in o))); for (const d in o) l[o[d] - 1] = d; return l.map(d => d === null ? resto.pop() : d).join(""); }

test("são seis corridas, à vez nos três circuitos, e o que está guardado conta com os adversários por esta ordem", () => {
  assert.deepEqual(CP.ETAPAS.map(e => e.pista), ["barlavento", "linha", "planalto", "barlavento", "linha", "planalto"]); assert.deepEqual(CP.ETAPAS.map(e => e.luz), ["dia", "dia", "dia", "fim", "fim", "fim"], "cada circuito vê-se às duas horas");
  assert.deepEqual(CP.QUEM, ["eu", "maximo", "valter", "luis", "lanca", "carlos", "fernando", "jorge", "oscar", "felix"], "se RIVAIS mudar de ordem, os campeonatos guardados passam a ser de outros");
});

test("na primeira corrida parte-se a meio; nas outras, os seis primeiros trocam de ordem e os últimos ficam onde acabaram", () => {
  for (const id of ["barlavento", "linha", "planalto"]) {
    B.usa(id); const nova = r => LC.nova({ nivel: "medio", voltas: 1, carros: 10, semente: 5, ...CP.partida(r) }); assert.equal(nova([]).eu.grelha, 5); assert.equal(CP.lugar([]), 5);
    for (const [r, g] of [["1234567890", "6543217890"], ["0987654321", "5678904321"], ["9876543210", "4567893210"]]) { const R = nova([qualquer(), r]); assert.equal(CP.escreve(R.carros.map(k => k.quem.id)), g); assert.equal(R.eu.grelha, g.indexOf("0") + 1); assert.equal(CP.lugar([r]), R.eu.grelha); }
  }
});

test("a classificação soma os pontos de cada corrida e desempata por vitórias, depois por segundos lugares, e por fim pela última corrida", () => {
  assert.deepEqual(CP.tabela(["1023456789"]).map(q => q.p), [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]); const t = CP.tabela(["1023456789", "0213456789"]); assert.deepEqual(t.slice(0, 3).map(q => [q.id, q.p, q.pos]), [["eu", 43, 1], ["maximo", 40, 2], ["valter", 33, 3]]); assert.deepEqual(eu(["1023456789", "0213456789"]).l, [2, 1]);
  /* 25 + 1 e 18 + 8: com os mesmos 26 pontos, vale mais uma vitória, mesmo que a última corrida tenha corrido pior */
  assert.deepEqual(CP.tabela(["0123456789", "2345617890"]).filter(q => q.p === 26).map(q => q.id), ["eu", "maximo"]);
  /* com as mesmas vitórias e os mesmos lugares, à frente quem ficou melhor na última */
  assert.deepEqual(CP.tabela(["0123456789", "1023456789"]).slice(0, 2).map(q => q.id), ["maximo", "eu"]); assert.deepEqual(CP.tabela(["1023456789", "0123456789"]).slice(0, 2).map(q => q.id), ["eu", "maximo"]);
  for (let k = 0; k < 300; k++) { /* em qualquer campeonato: os pontos dão sempre a mesma soma, e a ordem é a deles */
    const r = Array.from({ length: 1 + sorte(6) }, qualquer), t = CP.tabela(r); assert.equal(t.reduce((s, q) => s + q.p, 0), 101 * r.length); assert.deepEqual(t.map(q => q.pos), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (let j = 1; j < N; j++) { const [a, b] = [t[j - 1], t[j]]; assert.ok(a.p >= b.p); if (a.p === b.p) { const c = q => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => String(q.l.filter(x => x === n).length)).join(""), [x, y] = [c(a), c(b)]; assert.ok(x > y || x === y && a.l.at(-1) < b.l.at(-1), JSON.stringify([a, b])); } }
  }
});

test("antes da última corrida, diz ao certo com que lugar se ganha o título, quem tem de ficar para trás e até onde ainda se pode chegar", () => {
  let basta = 0, trava = 0, longe = 0; for (let k = 0; k < 1500; k++) {
    const r = Array.from({ length: 5 }, () => sorte(3) ? com({ 0: 1 + sorte(4), [1 + sorte(3)]: 1 + sorte(4) + 4 }) : qualquer()), f = CP.falta(r), acaba = o => eu(r.concat(com(o))).pos, d = id => CP.QUEM.indexOf(id);
    if (f.basta) { /* com esse lugar ou melhor ganha-se sempre; com o seguinte, há quem o possa tirar */
      basta++; for (let j = 0; j < 12; j++) assert.equal(acaba({ 0: 1 + sorte(f.basta) }), 1, JSON.stringify([r, f])); if (f.basta < N) assert.ok([1, 2, 3, 4, 5, 6, 7, 8, 9].some(q => acaba({ 0: f.basta + 1, [q]: 1 }) > 1), JSON.stringify([r, f])); else assert.equal(f.dono, "eu"); assert.deepEqual([f.trava, f.melhor], [[], 1]);
    } else {
      assert.notEqual(f.dono, "eu"); for (let j = 0; j < 12; j++) assert.ok(acaba({ 0: 1 }) >= f.melhor && acaba({}) >= f.melhor, JSON.stringify([r, f])); assert.ok(f.trava.length); if (f.melhor === 1) trava++; else longe++;
      for (const q of f.trava) { if (q.pos > 2) assert.ok(acaba({ 0: 1, [d(q.id)]: q.pos - 1 }) > 1); if (q.pos <= N && f.trava.length === 1) assert.equal(acaba({ 0: 1, [d(q.id)]: q.pos }), 1, JSON.stringify([r, f])); if (q.pos > N) assert.ok(f.melhor > 1); }
      /* e chega-se mesmo a esse lugar: cada adversário no pior lugar que ainda lhe sobra, a começar por quem mais precisa de ficar para trás */
      const pos = q => (f.trava.find(z => z.id === q) || { pos: 2 }).pos, l = CP.QUEM.slice(1).sort((a, b) => pos(b) - pos(a)), o = { 0: 1 }, livres = [10, 9, 8, 7, 6, 5, 4, 3, 2], perdidos = []; for (const id of l) if (pos(id) <= livres[0]) o[d(id)] = livres.shift(); else perdidos.push(id); for (const id of perdidos) o[d(id)] = livres.shift(); assert.equal(acaba(o), f.melhor, JSON.stringify([r, f, o]));
    }
    if (f.dono) for (let j = 0; j < 12; j++) assert.equal(CP.tabela(r.concat(qualquer()))[0].id, f.dono);
  } assert.ok(basta > 100 && trava > 100 && longe > 30, JSON.stringify([basta, trava, longe]));
});

test("o título pode ficar decidido antes do fim, e no fim é de quem vai à frente", () => {
  const ganha = "0123456789", perde = "1234567890"; assert.equal(CP.falta([ganha]).dono, ""); assert.equal(CP.falta(Array(3).fill(ganha)).dono, "", "75 a 54 e três por correr"); assert.equal(CP.falta(Array(5).fill(ganha)).dono, "eu"); assert.equal(CP.falta(Array(5).fill(perde)).dono, "maximo"); assert.equal(CP.falta(Array(5).fill(perde)).melhor, 8, "5 pontos e uma vitória são 30: passa os que têm 10 e 20, mas não o que tem 30 e soma sempre mais um");
  for (let k = 0; k < 400; k++) { const r = Array.from({ length: 6 }, qualquer); assert.equal(CP.falta(r).dono, CP.tabela(r)[0].id); const c = r.slice(0, 2 + sorte(4)), dono = CP.falta(c).dono; if (dono) assert.equal(CP.tabela(c.concat(Array.from({ length: 6 - c.length }, qualquer)))[0].id, dono); }
});

test("diz por palavras o que falta, sem nunca errar nas contas", () => {
  const S = CP.situacao, G = CP.naGrelha, ganha = "0123456789", perde = "1234567890";
  assert.equal(S(["1023456789"]), "Vais em 2.º, a 7 pontos do Estapeno."); assert.equal(S([ganha]), "Vais à frente, com 7 pontos de avanço sobre o Estapeno."); assert.equal(S(["0123456789", "1023456789"]), "Vais em 2.º, com os mesmos pontos do Estapeno."); assert.equal(S(["1023456789", "0123456789"]), "Vais à frente, com os mesmos pontos do Estapeno."); assert.equal(S(["5012346789"]), "Vais em 2.º, a 7 pontos do Carlos do Clero.");
  assert.equal(S(Array(5).fill(ganha)), "O título já é teu, e ainda falta uma corrida."); assert.equal(S(Array(5).fill(perde)), "O título já é do Estapeno, mas ainda podes acabar em 8.º."); assert.equal(S(["0123456789", "0987654321", "0567891234", "0345678912"]), "O título já é teu, e ainda faltam duas corridas.");
  assert.deepEqual([G([]), G([ganha]), G(Array(4).fill(ganha)), G(Array(5).fill(ganha)), G(Array(5).fill(perde))], ["", "Corrida 2 de 6", "Corrida 5 de 6", "O título já é teu", "Última corrida"]);
  /* antes da última, a frase bate sempre com o que pode acontecer */
  const vistas = {}; for (let k = 0; k < 1500; k++) {
    const r = Array.from({ length: 5 }, () => sorte(3) ? com({ 0: 1 + sorte(4), [1 + sorte(3)]: 1 + sorte(4) + 4 }) : qualquer()), f = CP.falta(r), t = S(r), g = G(r), acaba = o => eu(r.concat(com(o))).pos, tipo = t.replace(/\d+/g, "N").replace(/(ao?) (Carlos do Clero|Félix da Encosta|\p{L}+)(, ao [^.]+| e ao [^.]+)*\./u, "$1 X.").replace(/(do|que o) (Carlos do Clero|Félix da Encosta|Estapeno|Botas|Hamiltão|Passeio|Afonso|Russo|Pastor)/, "$1 X"); vistas[tipo] = (vistas[tipo] || 0) + 1;
    let m = /^O título é teu se acabares a última em (\d+)\.º ou melhor\.$/.exec(t); if (m) { assert.equal(acaba({ 0: +m[1] }), 1); assert.equal(g, "O título é teu com um " + m[1] + ".º lugar"); }
    m = /ainda podes acabar em (\d+)\.º/.exec(t); if (m) { assert.ok(+m[1] < eu(r).pos && acaba({ 0: 1 }) >= +m[1]); assert.equal(g, "Última corrida"); } m = /podes segurar o (\d+)\.º/.exec(t); if (m) assert.equal(+m[1], eu(r).pos);
    if (/^Se ganhares/.test(t)) { assert.equal(acaba({ 0: 1 }), 1); assert.equal(g, "Se ganhares, o título é teu"); } if (/espera que/.test(t)) { assert.equal(g, "Para o título, tens de ganhar"); assert.equal(f.melhor, 1); } assert.doesNotMatch(t, /undefined|null|NaN| {2}|11\.º/);
  } assert.ok(Object.keys(vistas).length >= 7, JSON.stringify(vistas, null, 1));
});

test("um campeonato guardado que não faça sentido não se abre", () => {
  const bom = { nivel: "medio", voltas: 3, r: ["1023456789", "0213456789"] }; assert.deepEqual(CP.le({ ...bom, mais: 1 }), bom); assert.deepEqual(CP.le(JSON.parse(JSON.stringify(bom))), bom); assert.notEqual(CP.le(bom).r, bom.r); assert.equal(CP.escreve(CP.ordem("4017235896")), "4017235896");
  for (const mau of [null, undefined, "", 3, [], {}, { ...bom, nivel: "impossivel" }, { ...bom, nivel: "constructor" }, { ...bom, voltas: "3" }, { ...bom, voltas: 0 }, { ...bom, voltas: 1.5 }, { ...bom, voltas: 1e9 }, { ...bom, r: [] }, { ...bom, r: "1023456789" }, { ...bom, r: Array(7).fill("1023456789") }, { ...bom, r: ["1023456788"] }, { ...bom, r: ["102345678"] }, { ...bom, r: ["1023456789", 1023456789] }, { ...bom, r: ["1023456789", null] }, { ...bom, r: [["1", "0"]] }, { ...bom, r: { length: 1, 0: "1023456789" } }]) assert.equal(CP.le(mau), null, JSON.stringify(mau));
});

/* ---------- No ecrã ---------- */
const MEU = { pedais: 2, vezes: 9, tipo: "corrida", opc: { luz: "auto" } }, CAMP = { nivel: "medio", voltas: 3 }, ate = (p, f, v) => p.waitForFunction(f, v, { timeout: 60000 }), texto = (p, s) => p.locator(s).textContent(), linhas = p => p.locator(".bo-classe li").evaluateAll(l => l.map(n => [...n.children].map(x => x.textContent)));
/* cada altura do campeonato, com as frases mais compridas que lá cabem */
const ALTURAS = {
  "por começar": [], "a meio": ["1302456789", "9012345678"], "à frente": ["0912345678", "0912345678"], "a última": ["1023456789", "0213456789", "1023456789", "0213456789", "1023456789"], "o título": ["1302456789", "3012456789", "0132456789", "1230456789", "0312465789", "0132456789"], "segundo": Array(6).fill("1023456789"), "terceiro": Array(6).fill("1203456789"), "último": Array(6).fill("1234567890")
};
const poe = (p, r) => p.evaluate(([c, r]) => { const { M, K, menu } = J(); K.G.camp = true; M.camp = r.length ? { ...c, r } : null; Object.assign(M.tacas, { facil: 1, medio: 2, dificil: 3, extremo: 10 }); menu(); }, [CAMP, r]);

test("cabe tudo no campeonato: por começar, a meio, na última corrida e acabado, em todos os ecrãs, sem nada cortado nem por cima de nada", async () => {
  const { p, c, erros } = await abre({ parado: true, guardado: { settings: { sala3d: "nao", theme: "light", anim: "reduced", name: "Bartolomeu Dias" }, bolide: MEU } }), faltas = [], percorre = await ecras(p, c, faltas); await p.evaluate(() => { J().s.desenha = () => {}; });
  for (const [fase, r] of Object.entries(ALTURAS)) { await poe(p, r); await percorre(fase, cabeNoPainel); }
  /* a pausa e o resultado de uma corrida, com os pontos */
  CAMP.voltas = 1; await poe(p, ALTURAS["a última"]); await p.locator(".bo-acoes .primary").click(); await ate(p, () => J().modo === "corre", null); await avanca(p, 900, .97); await p.evaluate(() => { document.querySelector('[data-a="pausa"]').click(); }); assert.equal(await texto(p, ".bo-sub"), "Corrida 6 de 6, Linha"); await percorre("pausa", cabeNoPainel); await p.getByRole("button", { name: "Continuar" }).click(); await ate(p, () => J().modo === "corre", null); await acaba(p, .97);
  assert.equal(await p.locator(".com-pontos strong").count(), 10); await p.evaluate(() => { document.querySelector(".bo-capa h3").textContent = "10.º lugar"; document.querySelector(".bo-dados").textContent = "Melhor volta: 1:24.345, a mais rápida"; }); await percorre("resultado", cabeNoPainel); assert.deepEqual(faltas, []); assert.deepEqual(erros, []);
});

test("um campeonato: escolhe-se o nível, corre-se, somam-se os pontos, muda-se de circuito, fecha-se a app a meio e continua-se noutro dia", async () => {
  const { p, erros } = await abre({ guardado: { bolide: { ...MEU, corrida: { nivel: "facil", voltas: 3, carros: 4, partida: "frente" }, corridas: { "barlavento:facil": { vezes: 1, vitorias: 1, pos: 1, de: 4 } } } } });
  assert.deepEqual(await p.locator(".bo-qual button").evaluateAll(l => l.map(b => [b.textContent, b.getAttribute("aria-pressed")])), [["Uma corrida", "true"], ["Campeonato", "false"]]); await p.getByRole("button", { name: "Campeonato" }).click();
  assert.equal(await texto(p, ".bo-capa h3"), "Campeonato"); assert.match(await texto(p, ".bo-dados"), /^Ao todo, cerca de 30 minutos\./); await p.getByRole("radio", { name: /^Médio/ }).click(); await p.getByRole("radiogroup", { name: "Voltas" }).getByRole("radio", { name: "1", exact: true }).click(); assert.match(await texto(p, ".bo-dados"), /^Ao todo, cerca de 10 minutos\./);
  assert.deepEqual([await p.locator(".bo-senhas li").count(), await p.locator(".bo-pistas").isVisible(), await p.locator(".bo-niveis small").allTextContents()], [6, false, Array(4).fill("Por correr")], "as taças não se misturam com as corridas soltas");
  /* a primeira corrida: dez carros, do 5.º lugar, seja o que for que se escolheu para as outras */
  await p.getByRole("button", { name: "Começar" }).click(); await ate(p, () => J().modo === "partida"); assert.deepEqual(await p.evaluate(() => { const { X } = J().K; return [X.carros.length, X.eu.pos, X.N.id, X.voltas, J().pista]; }), [10, 5, "medio", 1, "barlavento"]); assert.ok(!(await guardado(p, "bolide")).camp, "só há campeonato depois de uma corrida acabada");
  await ate(p, () => J().modo === "corre"); await acaba(p, .97); assert.equal(await texto(p, ".bo-sub"), "Corrida 1 de 6, Barlavento"); const l1 = await linhas(p); assert.deepEqual(l1.map(l => l.at(-1)), CP.PONTOS.map(n => "+" + n)); assert.equal(await p.locator(".bo-classe .falta").count(), 0, "já acabaram todos");
  const M = await guardado(p, "bolide"), eu1 = l1.findIndex(l => l[2] === "Tu"), r1 = M.camp.r[0]; assert.deepEqual([M.camp.nivel, M.camp.voltas, M.camp.r.length, r1.indexOf("0"), M.corridas], ["medio", 1, 1, eu1, { "barlavento:facil": { vezes: 1, vitorias: 1, pos: 1, de: 4 } }]);
  await p.getByRole("button", { name: "Ver o campeonato" }).click(); await ate(p, () => [...document.querySelectorAll(".bo-pontos em")].reduce((a, n) => a + +n.textContent, 0) === 101); assert.deepEqual((await linhas(p)).map(l => [l[2], l[3]]), l1.map((l, j) => [l[2], String(CP.PONTOS[j])]));
  assert.deepEqual(await p.locator(".bo-senhas li").evaluateAll(l => l.map(n => n.className.replace(/^(dia|fim) ?/, "") + " " + n.textContent)), [(eu1 ? "feita " : "feita ganha ") + (eu1 + 1) + ".º", "agora 2", "falta 3", "falta 4", "falta 5", "falta 6"]);
  /* fecha-se a app: na sala diz-se em que ponto ficou, e o jogo reabre na classificação */
  await p.evaluate(() => { location.hash = ""; }); assert.match(await p.locator('.mn-tile[data-g="bolide"]').textContent(), /Campeonato: 1 de 6/); await p.reload(); await p.evaluate(() => { window.J = () => Sala.gameById("bolide").jogo()._; location.hash = "#/bolide"; }); await p.locator('.bo[data-modo="menu"] .bo-pontos').waitFor({ timeout: 90000 }); await semPintar(p); assert.equal((await linhas(p)).length, 10); assert.match(await texto(p, ".bo-sub"), /^Vais /);
  /* a segunda é no outro circuito, e os seis primeiros da primeira partem por ordem trocada */
  await p.getByRole("button", { name: "Corrida 2: Linha" }).click(); await ate(p, () => J().modo === "partida"); assert.deepEqual(await p.evaluate(() => { const { X } = J().K; return [J().pista, X.ordem.map(k => k.quem.id)]; }), ["linha", [5, 4, 3, 2, 1, 0, 6, 7, 8, 9].map(j => CP.QUEM[+r1[j]])]); assert.equal(await texto(p, ".bo-faixa span"), "Corrida 2 de 6");
  /* uma corrida deixada a meio não conta */
  await ate(p, () => J().modo === "corre"); await avanca(p, 900, .9); await p.keyboard.press("Escape"); await p.getByRole("button", { name: "Terminar" }).click(); await p.getByText("Essa corrida não contou. Podes corrê-la outra vez.").waitFor(); assert.deepEqual((await guardado(p, "bolide")).camp, M.camp); await p.getByRole("button", { name: "Corrida 2: Linha" }).waitFor();
  /* desistir pede confirmação, e as taças não se perdem */
  await p.getByRole("button", { name: "Desistir" }).click(); await p.getByRole("button", { name: "Continuar" }).click(); assert.deepEqual((await guardado(p, "bolide")).camp, M.camp); await p.getByRole("button", { name: "Desistir" }).click(); await p.locator("dialog").getByRole("button", { name: "Desistir" }).click(); await p.getByRole("button", { name: "Começar" }).waitFor(); assert.equal((await guardado(p, "bolide")).camp, null);
  /* as corridas soltas ficaram como estavam */
  await p.getByRole("button", { name: "Uma corrida" }).click(); assert.deepEqual([await p.locator(".bo-pistas").isVisible(), await p.locator(".bo-niveis small").allTextContents(), await p.locator('.bo-escolha [aria-checked="true"]').allTextContents()], [true, Array(4).fill("Por correr"), ["1", "4", "À frente"]]); assert.deepEqual(erros, []);
});

test("a última corrida: diz-se de quem é o título enquanto se corre, e no fim há taça, que fica guardada, e o nível seguinte", async () => {
  const cinco = ["0123456789", "1023456789", "0123456789", "1023456789", "0123456789"], { p, erros } = await abre({ deitado: true, guardado: { bolide: { ...MEU, pista: "planalto", corrida: { nivel: "facil", voltas: 1, carros: 10, partida: "meio", camp: true }, camp: { nivel: "facil", voltas: 1, r: cinco }, tacas: { facil: 3, medio: "x", extremo: 99 } } } });
  assert.equal(await texto(p, ".bo-sub"), "Se ganhares a última corrida, o título é teu."); await p.evaluate(() => { window.ditos = new Set(); const f = document.querySelector(".bo-faixa b"); new MutationObserver(() => ditos.add(f.textContent)).observe(f, { childList: true, characterData: true, subtree: true }); });
  await p.getByRole("button", { name: "Corrida 6: Planalto" }).click(); await ate(p, () => J().modo === "partida"); assert.equal(await texto(p, ".bo-faixa span"), "Se ganhares, o título é teu"); await ate(p, () => J().modo === "corre"); await p.evaluate(() => { const { K, avanca } = J(); for (let k = 0; k < 600; k++) { avanca(6, .97); K.hud(.1); } }); await acaba(p, .97); /* os mostradores atualizam-se dez vezes por segundo */
  assert.equal(await texto(p, ".bo-capa h3"), "Vitória"); assert.ok(await p.evaluate(() => [...ditos].some(t => /^Assim, o título é /.test(t))), "a meio diz-se como está o título"); await p.getByRole("button", { name: "Ver o campeonato" }).click(); assert.equal(await texto(p, ".bo-capa h3"), "O título\né teu!"); assert.equal(await p.locator(".bo-taca svg").getAttribute("aria-label"), "Taça de ouro"); assert.match(await texto(p, ".bo-sub"), /^Fácil: \d+ pontos, 4 vitórias$/);
  const M = await guardado(p, "bolide"); assert.deepEqual([M.camp.r.length, M.camp.r.slice(0, 5), M.tacas], [6, cinco, { facil: 1 }]); await p.getByRole("button", { name: "Partilhar" }).click(); await p.locator("#modal-body").waitFor(); await p.evaluate(() => Sala.modal.close(true));
  await p.getByRole("button", { name: "Subir a Médio" }).click(); assert.deepEqual([(await guardado(p, "bolide")).camp, await p.locator(".bo-niveis small").allTextContents(), await p.locator('.bo-niveis [aria-checked="true"] b').textContent()], [null, ["Ouro", "Por correr", "Por correr", "Por correr"], "Médio"]); assert.deepEqual(erros, []);
});

test("o que está guardado pode vir estragado: um campeonato que não faz sentido ignora-se, e o jogo abre na mesma", async () => {
  for (const camp of ["x", { nivel: "médio", voltas: 3, r: ["0123456789"] }, { nivel: "medio", voltas: 3, r: ["0123456788"] }, { nivel: "medio", voltas: -1, r: ["0123456789"] }, { nivel: "medio", voltas: 3, r: Array(9).fill("0123456789") }, { nivel: "medio", voltas: 3, r: [["<b>"]] }]) {
    const { p, erros } = await abre({ guardado: { bolide: { ...MEU, corrida: { nivel: "medio", voltas: 3, carros: 10, partida: "meio", camp: true }, camp, tacas: ["ouro"] } } }); await p.getByRole("button", { name: "Começar" }).waitFor(); assert.deepEqual([await p.locator(".bo-pontos").count(), await p.locator(".bo-niveis small").allTextContents()], [0, Array(4).fill("Por correr")], JSON.stringify(camp)); assert.deepEqual(erros, []); await p.context().close();
  }
});

