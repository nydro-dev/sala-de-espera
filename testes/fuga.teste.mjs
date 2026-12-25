/* A Fuga do hospital: as regras, cada nível jogado por um robô, e o jogo no browser.   node --test testes/fuga.teste.mjs */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
import { semPintar, TELEMOVEIS } from "./ajuda-bolide.mjs";
import { F, joga, aDireito, serve, gravaDia } from "./ajuda-fuga.mjs";
let A; before(async () => { A = await arranca(); }); after(() => A.fim());
const { NIVEIS } = F, furtivos = NIVEIS.filter(n => !n.foge), guardado = p => p.evaluate(() => JSON.parse(localStorage.getItem("sde:fuga")));

test("dezoito fugas, com mapas direitos, e o que o menu diz bate certo", () => {
  assert.equal(NIVEIS.length, 18); assert.equal(new Set(NIVEIS.map(n => n.id)).size, 18); assert.match(readFileSync("js/games/fuga.js", "utf8"), /TOTAL = 18;/);
  for (const n of NIVEIS) { assert.equal(new Set(n.mapa.map(l => l.length)).size, 1, n.id + ": linhas com larguras diferentes"); assert.match(n.id, /^[a-z]{1,12}$/); const t = n.mapa.join(""); for (const c of ["@", "E", "*"]) assert.equal(t.split(c).length, 2, n.id + ": tem de haver um " + c); assert.ok(n.nome && n.dica); }
});

test("todas as fugas se conseguem fazer com as três estrelas", () => {
  for (const N of NIVEIS) { const S = joga(N); assert.equal(S.fim, "fugiu", N.id); assert.deepEqual(F.estrelas(S).map(Number), [1, 1, 1], N.id); assert.ok(S.t < 60, N.id + " em " + S.t.toFixed(1) + " s"); }
});

test("correr a direito para a saída não chega: é preciso ir de fininho", () => {
  for (const N of furtivos) assert.equal(aDireito(N).fim, "apanhado", N.id);
});

test("parado à partida ninguém dá por nós, e os mesmos comandos dão sempre a mesma fuga", () => {
  for (const N of furtivos) { const S = F.nova(N); for (let k = 0; k < 60 * 20; k++) F.passo(S, { x: 0, z: 0 }); assert.equal(S.vistos, 0, N.id); assert.equal(S.fim, F.nova(N).fim, N.id); }
  const um = () => { const S = F.nova(NIVEIS[7]); for (let k = 0; k < 1500; k++) F.passo(S, { x: Math.sin(k / 40), z: -Math.cos(k / 90), acao: k % 200 === 0 }); return JSON.stringify([S.eu, S.gente, S.t, S.fim]); }; assert.equal(um(), um());
});

/* Um nível pequeno, só para experimentar uma regra: quem foge à esquerda, alguém à direita. */
const prova = (gente, linha = "#@.........A#", o = {}) => F.nova({ id: "prova", ambiente: 1, mapa: ["######E######", "#...........#", "#...........#", linha, "#...........#", "#############"].map(l => l.padEnd(13, "#")), gente, ...o }), espera = (S, s, k = {}) => { const ev = []; for (let i = 0; i < s * 60 && !S.fim; i++) { F.passo(S, { x: 0, z: 0, ...k, acao: k.acao && !i }); ev.push(...S.ev.map(e => e.e)); } return ev; };

test("a segunda noite: brinquedos, sestas, elevador e bata fazem o que prometem", () => {
  let S = prova([{ rota: "A", olha: 0 }], "#@.t....A..#"); let ev = espera(S, 1.8, { x: .5 }); assert.ok(ev.includes("apita") && ev.includes("ouviu"), "o brinquedo ouve-se");
  S = prova([{ rota: "A", olha: 180, dorme: true }], "#@....A.....#"); espera(S, 2, { x: .3 }); assert.equal(S.vistos, 0); assert.ok(S.gente[0].dorme, "a dormir não se vê"); assert.ok(espera(S, 1, { x: 1 }).includes("acorda"), "passos a correr acordam");
  S = prova([{ tipo: "seguranca", rota: "A", olha: 180 }], "#@....j...A.#"); S.eu.x = 6.3; S.eu.z = 3.5; const T = structuredClone(S); espera(T, 2); assert.ok(T.vistos, "sem bata, apanha-se com os olhos");
  espera(S, 3, { acao: true }); assert.ok(S.eu.bata); assert.equal(S.vistos, 0, "de bata, não desconfiam"); espera(S, 1, { x: -1 }); assert.ok(S.gente[0].susto > .3 || S.vistos, "a correr, desconfiam");
  S = prova([{ tipo: "medico", rota: "A", olha: 180, muda: { ve: 9 } }], "#@....j...A.#"); S.eu.x = 6.3; espera(S, 3, { acao: true }); assert.ok(S.vistos, "os médicos não se enganam");
  S = prova([], "#u.@......#u#"); S.eu.x = 1.5; S.eu.z = 3.4; ev = espera(S, 2.2, { acao: true }); assert.ok(ev.includes("plim")); assert.ok(Math.abs(S.eu.x - 11.5) < .1 && !S.eu.esc);
});

/* ---------- A Fuga do dia ---------- */
const FD = globalThis.SalaLogica.fugaDia, data = n => new Date(Date.UTC(2026, 11, 21) + n * 864e5).toISOString().slice(0, 10);

test("a Fuga do dia: há uma para cada noite, e todas as que se experimentam têm saída e o tempo prometido", () => {
  assert.equal(globalThis.SALA_FUGA_DIAS.length, FD.CICLO * 3, "correr scripts/fuga-dias.mjs"); for (const l of [FD.PARTIDA, FD.SALAS, FD.SAIDA]) for (const p of l) assert.ok(p.m.every(x => x.length === 15), p.nome);
  /* hoje, a próxima semana e mais trinta e tal espalhadas pelo ciclo */
  const hoje = Math.round((Date.now() - Date.UTC(2026, 11, 21)) / 864e5), ns = new Set([...Array(8).keys()].map(k => hoje + k)); for (let n = hoje % 41; n < FD.CICLO; n += 41) ns.add(n);
  for (const n of ns) { const N = FD.doDia(data(n)), r = serve(N); assert.equal(r.nao, undefined, data(n)); assert.equal(Math.ceil(r.casa / 100) * 100, N.casa, data(n) + ": as regras mudaram; correr scripts/fuga-dias.mjs"); }
  assert.notDeepEqual(FD.doDia(data(5)).mapa, FD.doDia(data(6)).mapa); assert.deepEqual(FD.doDia(data(5)).mapa, FD.doDia(data(5 + FD.CICLO)).mapa); assert.ok(FD.doDia("2020-02-29").casa > 0);
});

test("a Fuga do dia repete-se igual a partir dos comandos, e arredondá-los não faz correr quem ia devagar", () => {
  for (const n of [4, 6, 9]) { const r = gravaDia(data(n)); assert.equal(r.S.fim, "fugiu", data(n)); assert.deepEqual(FD.repetir({ dia: data(n), log: r.log }), { ms: r.ms, e: r.e, total: r.total }); assert.equal(FD.repetir({ dia: data(n), log: r.log.slice(0, -2) }).erro, "por acabar"); }
  for (let a = 0; a < 360; a += 3) for (const f of [.2, .5, .6, .61]) { const k = FD.comando(FD.escreve({ x: Math.cos(a / 57.3) * f, z: Math.sin(a / 57.3) * f }), 0), d = Math.hypot(k.x, k.z); assert.ok(d <= F.LIMIAR && Math.abs(d - f) < .07, a + " " + f); }
  for (const c of ["", "0", "__", "a!", null]) assert.ok(FD.repetir({ dia: data(1), log: c }).erro);
});

test("no ecrã, a Fuga do dia: abre pelo endereço, guarda a melhor e o que se enviou bate certo com as regras", async () => {
  const { p, c, erros } = await abre({ parado: true, guardado: { online: { alcunha: "Eu", sessao: null }, fuga: { dia: { d: "<b>", total: 5 }, serie: { n: "x" } } } }); assert.equal(await p.locator(".fu-dodia em").textContent(), "Nova");
  await p.evaluate(() => { location.hash = "#/fuga/dia"; }); await p.getByText("Tempo da casa").waitFor(); await p.getByRole("button", { name: "Fugir", exact: true }).click(); await modo(p, "corre"); assert.equal(await p.locator(".fu-topo b").textContent(), "Fuga do dia");
  await p.keyboard.down("ArrowLeft"); await p.waitForTimeout(400); await p.keyboard.up("ArrowLeft"); await p.evaluate(() => { const S = J().estado(); S.gente.length = 0; S.camaras.length = 0; S.eu.x = S.M.saida.x; S.eu.z = S.M.saida.z + .5; }); await modo(p, "resultado");
  const g = await guardado(p), t = await p.evaluate(() => Math.round(J().estado().t * 1000)); assert.deepEqual(g.dia.e, [1, 0, 1]); assert.equal(g.dia.total, t + 15000); assert.equal(g.serie.n, 1); assert.equal(Object.keys(g.n).length, 0, "não conta para as dezoito");
  const f = await p.evaluate(() => JSON.parse(localStorage.getItem("sde:online:fila"))); assert.deepEqual(f.map(x => [x.jogo, x.modo, x.ms, x.dia === g.dia.d]), [["fuga", "dia", t + 15000, true]]); assert.equal(f[0].log.length, Math.round(t * .06) * 2, "dois caracteres por passo");
  await p.getByRole("button", { name: "Outra fuga" }).click(); await p.getByText("O teu melhor").waitFor(); await p.getByRole("button", { name: "As dezoito fugas" }).click(); assert.match(await p.locator(".fu-dodia").textContent(), /Hoje: 0:1/); assert.deepEqual(erros, []); await c.close();
});

test("quem já tinha feito a décima segunda fuga encontra a seguinte aberta", async () => {
  const { p, c, erros } = await abre({ parado: true, guardado: { fuga: { aberto: 12, ult: 11, n: { porta: { ms: 30000, e: [1, 0, 0] } } } } }); assert.equal(await p.locator(".fu-niveis button:not(:disabled)").count(), 13); assert.deepEqual(erros, []); await c.close();
});

async function abre(o = {}) {
  const r = await pagina(A.b, A.url, { semRelogio: true, ...o, guardado: { "seenHelp:fuga": true, ...o.guardado } }); await semPintar(r.p);
  assert.deepEqual(r.pedidos.filter(u => /js\/fuga\/|fuga-niveis|css\/fuga|three/.test(u)), [], "nada do 3D antes de abrir o jogo");
  await r.p.evaluate(() => { window.J = () => Sala.gameById("fuga").jogo(); location.hash = "#/fuga"; }); await r.p.locator('.fu[data-modo="menu"]').waitFor({ timeout: 90000 }); return r;
}
const modo = (p, m) => p.locator(`.fu[data-modo="${m}"]`).waitFor({ timeout: 60000 });
/* Põe a pessoa mesmo à porta, com quem anda por ali virado para outro lado. */
const aPorta = p => p.evaluate(() => { const S = J().estado(); S.pastel = true; S.gente.length = 0; S.eu.x = S.M.saida.x; S.eu.z = S.M.saida.z + .9; });

test("no ecrã: fugir, parar, chegar à saída, e o que se ganhou fica guardado", async () => {
  const { p, c, erros } = await abre(); await p.getByRole("button", { name: "Fugir", exact: true }).click(); await modo(p, "corre");
  const z = await p.evaluate(() => J().estado().eu.z); await p.keyboard.down("ArrowUp"); await p.waitForFunction(z => J().estado().eu.z < z - .4, z, { timeout: 60000 }); await p.keyboard.up("ArrowUp");
  await p.keyboard.press("Escape"); await modo(p, "pausa"); const t = await p.evaluate(() => J().estado().t); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => J().estado().t), t, "em pausa o tempo não anda");
  await p.getByRole("button", { name: "Continuar" }).click(); await modo(p, "corre"); await aPorta(p); await p.keyboard.down("ArrowUp"); await modo(p, "resultado"); await p.keyboard.up("ArrowUp");
  assert.equal(await p.locator(".fu h3").textContent(), "Fugiste!"); assert.equal(await p.locator(".fu-estrelas li.on").count(), 3);
  const g = await guardado(p); assert.deepEqual(g.n.sala.e, [1, 1, 1]); assert.ok(g.n.sala.ms > 0); assert.equal(g.aberto, 2);
  await p.getByRole("button", { name: "Próxima fuga" }).click(); await modo(p, "corre"); assert.match(await p.locator(".fu-topo b").textContent(), /^2\. /);
  /* Sair a meio larga tudo. */
  await p.evaluate(() => { location.hash = ""; }); await p.locator("#v-menu").waitFor({ state: "visible" }); assert.equal(await p.evaluate(() => /fu-/.test(document.documentElement.className) || !!document.querySelector(".fu")), false);
  assert.deepEqual(erros, []); await c.close();
});

test("no telemóvel: o polegar anda devagar perto e corre longe, e quem é apanhado pode tentar outra vez", async () => {
  const { p, c, erros } = await abre(), cdp = await c.newCDPSession(p), dedo = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y == null ? [] : [{ x: 180, y, id: 1 }] }), v = () => p.evaluate(() => { const e = J().estado().eu; return Math.hypot(e.vx, e.vz); });
  await p.getByRole("button", { name: "Fugir", exact: true }).click(); await modo(p, "corre"); await dedo("touchStart", 600); await dedo("touchMove", 575); await p.waitForFunction(() => J().estado().eu.vz < -.8, null, { timeout: 60000 }); assert.ok(await v() < 2.2);
  await dedo("touchMove", 530); await p.waitForFunction(() => J().estado().eu.vz < -3, null, { timeout: 60000 }); await dedo("touchEnd");
  await p.evaluate(() => { const S = J().estado(), g = S.gente[0]; S.eu.x = g.x + Math.cos(g.h) * .8; S.eu.z = g.z + Math.sin(g.h) * .8; }); await modo(p, "resultado"); assert.equal(await p.locator(".fu h3").textContent(), "De volta à sala");
  assert.equal((await guardado(p)).aberto, 1); await p.getByRole("button", { name: "Outra vez" }).click(); await modo(p, "corre"); assert.deepEqual(erros, []); await c.close();
});

test("um progresso estragado ou inventado não impede o jogo de abrir", async () => {
  const { p, c, erros } = await abre({ parado: true, guardado: { fuga: { n: { sala: { ms: "<b>", e: "x" }, "<img>": { ms: 1, e: [1, 1, 1] }, cafe: null }, aberto: 999, ult: -3 } } });
  assert.equal(await p.locator(".fu-niveis button:not(:disabled)").count(), 18); assert.equal(await p.locator(".fu-niveis i.on").count(), 0); assert.equal(await p.locator(".fu img").count(), 0); assert.deepEqual(erros, []); await c.close();
});

/* Cinco amigos inventados no quadro, um deles de nome comprido. */
const quadro = p => p.evaluate(() => { const a = document.querySelector(".fu-amigos"), d = a || document.querySelector(".fu-estrelas").appendChild(Object.assign(document.createElement("div"), { className: "fu-amigos" })); d.innerHTML = "<ol>" + [1, 2, 3, 4, 12].map(n => "<li><b>" + n + ".º</b><span>" + (n === 3 ? "Alcunha Comprida" : "Rita") + "</span><em>★★★</em><time>0:23,4</time></li>").join("") + "</ol><button class=\"fu-liga\" type=\"button\">Ver toda a gente</button>"; });

test("cabe tudo, com o entalhe e a barra do sistema: menu, jogo, pausa e resultado", async () => {
  const { p, c, erros } = await abre({ parado: true, guardado: { fuga: { aberto: 18, ult: 6, n: { lavandaria: { ms: 61200, e: [1, 1, 0] } } } } }), cdp = await c.newCDPSession(p), faltas = [];
  const percorre = async fase => { for (const [width, height, top, right, bottom, left] of TELEMOVEIS) {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, right, bottom, left } }); await p.setViewportSize({ width, height }); await p.waitForFunction(w => innerWidth === w, width); await p.evaluate(() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))));
    for (const x of await p.evaluate(({ x, y, X, Y }) => {
      const f = [], r = n => n.getBoundingClientRect(), nome = n => n.className + " " + (n.getAttribute("aria-label") || n.textContent).slice(0, 24), toca = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, ve = s => [...document.querySelectorAll(s)].filter(n => n.offsetWidth);
      const l = ve(".fu-topo, .fu-pausa, .fu-acao, .fu-dica, .fu-cam, .fu-painel button, .fu-cabeca h3, .topbar .icon-btn"), rola = ve(".fu-painel")[0], corre = rola && rola.scrollHeight > rola.clientHeight + 1;
      for (const n of l) { const b = r(n), noPainel = rola && rola.contains(n); if (b.left < x - 1 || b.right > X + 1 || !(noPainel && corre) && (b.top < y - 1 || b.bottom > Y + 1)) f.push(nome(n) + " sai do ecrã"); if (n.scrollWidth > n.clientWidth + 2) f.push(nome(n) + " com o texto cortado"); if (n.tagName === "BUTTON" && b.height < 43) f.push(nome(n) + " baixo demais para o dedo"); }
      if (!corre) for (let i = 0; i < l.length; i++) for (let k = 0; k < i; k++) if (toca(r(l[i]), r(l[k]))) f.push(nome(l[i]) + " por cima de " + nome(l[k])); return f;
    }, { x: left, y: top, X: width - right, Y: height - bottom })) faltas.push(`${fase} ${width}x${height}: ${x}`);
  } };
  await percorre("menu"); await p.locator(".fu-niveis button").nth(5).click(); await p.getByRole("button", { name: "Fugir", exact: true }).click(); await modo(p, "corre");
  /* o pior caso: câmaras desligadas, aviso comprido e botão de esconder, tudo ao mesmo tempo */
  await p.evaluate(() => { const S = J().estado(); S.semCamaras = 14; S.gente.length = 0; const q = S.M.quadros[0], a = SalaLogica.fuga; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { S.eu.x = q.x + x * .9; S.eu.z = q.z + z * .9; if (!S.M.solido[a.casa(S.M, S.eu.x, S.eu.z)] && a.perto(S)) break; } });
  await p.waitForFunction(() => /desligadas/.test(document.querySelector(".fu-cam").textContent)); await percorre("jogo"); await p.keyboard.press("Escape"); await modo(p, "pausa"); await percorre("pausa");
  await p.keyboard.press("Escape"); await modo(p, "corre"); await aPorta(p); await p.keyboard.down("ArrowUp"); await modo(p, "resultado"); await p.keyboard.up("ArrowUp"); await percorre("resultado");
  await p.getByRole("button", { name: "Outra fuga" }).click(); await p.locator(".fu-dodia").click(); await p.getByText("Tempo da casa").waitFor(); await quadro(p); await percorre("menu do dia"); await p.getByRole("button", { name: "Fugir", exact: true }).click(); await modo(p, "corre"); await p.evaluate(() => { const S = J().estado(); S.gente.length = 0; S.eu.x = S.M.saida.x; S.eu.z = S.M.saida.z + .5; }); await modo(p, "resultado"); await quadro(p); await percorre("resultado do dia");
  assert.deepEqual(faltas, []); assert.deepEqual(erros, []); await c.close();
});
