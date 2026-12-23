/* Bólide: a física repete-se ao milésimo, fora da pista não se ganha tempo, o servidor só aceita voltas verdadeiras, e o jogo
   abre, corre, faz pausa e guarda a volta com o telemóvel de pé e deitado. */
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
import "../js/data/circuito.js";
import "../js/logic/bolide.js";
import { validar } from "../server/lib/validar.js";
const B = globalThis.SalaLogica.bolide;
let A; const abertas = []; before(async () => { A = await arranca(); }); after(() => A.fim()); afterEach(async () => { for (const c of abertas.splice(0)) await c.close(); });

/* Uma volta lançada do piloto automático, gravada como a app a grava. */
function volta(arte) {
  const c = B.lancado(), log = [], piso = new Set(); let e = null;
  while (!c.ms) { const m = B.piloto(c, arte), k = B.codigo(m); B.passo(c, m); piso.add(c.piso); if (e) log.push(k); else if (c.voltas) e = B.estado(c); }
  return { e, log: B.escreve(log), ms: c.ms, piso: [...piso] };
}

test("os pilotos da casa fazem os tempos anunciados, sem sair da pista, e a repetição dá o mesmo ao milésimo", () => {
  let antes = 1e9;
  for (const p of B.PILOTOS) {
    const v = volta(p.arte), r = B.repetir(JSON.parse(JSON.stringify(v))); /* como se viesse guardada ou pela rede */
    assert.equal(v.ms, p.ms, p.nome); assert.equal(r.ms, p.ms); assert.ok(v.piso.every(q => q < 2), p.nome + " saiu da pista"); assert.ok(p.ms < antes); antes = p.ms;
    assert.ok(r.parciais.length === 2 && r.parciais[0] < r.parciais[1] && r.parciais[1] < r.ms);
  }
  assert.ok(volta(1).ms < B.PILOTOS.at(-1).ms, "o mais rápido da casa pode ser batido");
});

test("a física só usa contas que dão os mesmos bits em todos os motores", () => {
  const t = fs.readFileSync("js/logic/bolide.js", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(t, /\*\*|Date|performance|Math\.(?!abs|ceil|floor|max|min|round|sqrt)\w+/);
  for (let k = -40; k < 40; k++) { const a = k * .157, y = .3 * k, x = 7 - k * .2; assert.ok(Math.abs(B.arco(y, x) - Math.atan2(y, x)) < 1e-9, "arco " + a); }
});

test("fora da pista nunca se trava, acelera ou vira melhor do que em cima dela", () => {
  const P = B.pista(), vistos = new Set();
  for (let i = 0; i < P.n; i += 7) for (const lado of [-1, 1]) for (let f = 2.5; f < 30; f += 4) {
    const d = lado * (P.meia[i] + f), piso = B.solo(P, i, d); if (d > P.dir[i] - 2 || d < 2 - P.esq[i] || piso < 2 || vistos.has(piso + ":" + (i / 400 | 0))) continue; vistos.add(piso + ":" + (i / 400 | 0));
    for (const v of [15, 30, 50, 70, 88]) for (const m of [[0, 0, 1], [0, 1, 0], [1, .5, 0], [0, 0, 0]]) {
      const anda = (d, piso) => { const c = B.novo(i * P.ds, d, v); c.piso = piso; Object.assign(c, { vol: m[0], ac: m[1], tr: m[2] }); B.passo(c, B.comando(...m)); return c; }, na = anda(0, 0), fora = anda(d, piso);
      if (m[2]) assert.ok(fora.v >= na.v - 1e-9, `travar no chão ${piso} a ${v}`); else assert.ok(fora.v <= na.v + 1e-9, `andar no chão ${piso} a ${v}`); assert.ok(Math.abs(fora.r) <= Math.abs(na.r) + 1e-9, `virar no chão ${piso} a ${v}`);
    }
  }
  assert.deepEqual([...new Set([...vistos].map(q => q[0]))].sort(), ["2", "3", "4"]);
});

test("um carro encostado ao muro ou perdido na gravilha consegue sempre voltar à pista", () => {
  for (const passos of [60, 100, 140, 200]) {
    const c = B.lancado(); for (let k = 0; k < 900; k++) B.passo(c, B.piloto(c, .99)); for (let k = 0; k < passos; k++) B.passo(c, B.comando(0, 1, 0));
    for (let k = 0; k < 900; k++) B.passo(c, B.piloto(c, .9)); assert.ok(c.v > 10 && c.piso < 2 && !c.contra, passos + " passos em frente");
  }
});

test("o servidor calcula o tempo da volta e recusa o que não bate certo", () => {
  const v = volta(.9), b = { jogo: "bolide", modo: "barlavento", tempo: Math.round(v.ms / 1000), ms: v.ms, e: v.e, log: v.log }, erro = o => validar({ ...b, ...o }, "2026-12-23").erro;
  const r = validar(b, "2026-12-23"); assert.equal(r.pontos, 600000 - v.ms); assert.equal(r.tempo, Math.round(v.ms / 1000)); assert.match(r.tab, /^barlavento:\w{8,}$/); assert.equal(validar({ ...b, tempo: 1 }, "2026-12-23").tempo, r.tempo, "o tempo do aparelho não conta");
  assert.equal(erro({ ms: v.ms - 1 }), "versão"); assert.equal(erro({ log: v.log.slice(0, -40) }), "volta"); assert.equal(erro({ log: v.log + "AA" }), "volta"); assert.equal(erro({ modo: "dia" }), "jogo");
  for (const log of [null, 7, "", "á", ["AA"], "__".repeat(9000), "AA".repeat(20000)]) assert.equal(erro({ log }), "volta");
  /* O estado de partida tem de ser um carro na meta: nem mais à frente, nem mais depressa do que ele anda, nem com lixo. */
  const com = (k, q) => v.e.map((w, j) => j === k ? q : w);
  for (const e of [null, [], {}, com(0, v.e[0] + 30), com(3, v.e[3] * 1.3), com(3, -v.e[3]), com(5, 9), com(6, 2), com(2, NaN), com(2, "1"), com(9, null)]) assert.equal(erro({ e }), "volta", JSON.stringify(e));
});

/* O browser dos testes não tem placa gráfica, e o relógio a fingir pede imagens mais depressa do que ele as faz: ficavam centenas em fila.
   Aqui o jogo faz tudo menos pintar, e só pinta quando se pede (window.pinta). */
const semPintar = p => p.evaluate(() => { const G = WebGL2RenderingContext.prototype; for (const k of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) { const f = G[k]; G[k] = function (...a) { if (window.pinta) f.apply(this, a); }; } });

const abre = async o => {
  const { p, c, erros, pedidos } = await pagina(A.b, A.url, { ...o, guardado: { "seenHelp:bolide": true, ...o.guardado } }); abertas.push(c); await semPintar(p); if (o.deitado) await p.setViewportSize({ width: 812, height: 375 });
  assert.deepEqual(pedidos.filter(u => /bolide\/|circuito|css\/bolide|three/.test(u)), [], "nada do 3D antes de abrir o jogo");
  await p.evaluate(() => { window.J = () => Sala.gameById("bolide").jogo()._; location.hash = "#/bolide"; }); await p.locator('.bo[data-modo="menu"]').waitFor({ timeout: 90000 });
  return { p, c, erros };
}, guardado = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("sde:" + k)), k), avanca = (p, n, arte) => p.evaluate(([n, a]) => { J().avanca(n, a); return { modo: J().modo, ms: J().M.melhor && J().M.melhor.ms, dist: J().C.dist }; }, [n, arte]);

/* Pinta uma imagem a sério e conta as cores diferentes que lá estão. */
const cores = p => p.evaluate(() => {
  const { s, C } = J(), q = document.createElement("canvas"), x = q.getContext("2d"), v = new Set(); q.width = 30; q.height = 60; window.pinta = true; s.desenha(C, 0, [], null); window.pinta = false;
  x.drawImage(document.querySelector(".bo-tela"), 0, 0, 30, 60); const d = x.getImageData(0, 0, 30, 60).data; for (let i = 0; i < d.length; i += 4) v.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return v.size;
});

/* Onde está a câmara de longe, a contar do carro: metros para trás e para o lado. Vale para qualquer curva e qualquer volta. */
const camara = p => p.evaluate(() => { const { s, C } = J(), co = Math.cos(C.h), si = Math.sin(C.h); s.salta(); s.desenha(C, .6, [], null); const x = C.x - s.cam.position.x, z = C.z - s.cam.position.z; return [x * co + z * si, z * co - x * si]; });

test("de pé: menu, partida, uma volta guardada, medalha, ranking, estatísticas e saída limpa", async () => {
  const { p, c, erros } = await abre({}); assert.equal(await p.locator(".bo").getAttribute("data-lado"), "alto");
  assert.deepEqual(await p.locator(".bo-linha b").allTextContents(), ["Valter Botas", "Luís Hamiltão", "Carlos do Clero", "Jorge Russo", "Tu"]); assert.equal(await p.locator('.bo-linha[aria-checked="true"] b').textContent(), "Jorge Russo");
  await p.getByRole("button", { name: /^Amigos/ }).click({ force: true }); await p.getByText("Corridas com amigos na mesma pista. Em breve.").waitFor(); assert.equal(await p.locator(".bo").getAttribute("data-modo"), "menu");
  await p.getByRole("button", { name: "Arrancar" }).click(); let r; for (let k = 0; k < 14; k++) { r = await avanca(p, 450, .84); const [atras, lado] = await camara(p); assert.ok(atras > 5 && atras < 11 && Math.abs(lado) < 2.5, "câmara fora do sítio aos " + JSON.stringify({ r, atras, lado })); } assert.ok(r.modo === "corre" && r.ms > 85782 && r.ms < 95150, JSON.stringify(r)); assert.ok(await cores(p) > 20, "a imagem tem céu, pista e carro");
  const M = await guardado(p, "bolide"), v = await guardado(p, "bolide:volta"); assert.equal(M.medalha, "Bronze"); assert.equal(B.repetir(v).ms, M.melhor.ms, "a volta guardada repete-se fora do browser"); assert.deepEqual(B.repetir(v).parciais, M.melhor.parciais);
  assert.match(await p.locator(".bo-placa").textContent(), /Medalha de bronze/); assert.equal((await guardado(p, "rank"))["bolide:barlavento"][0].score, 600000 - M.melhor.ms); assert.equal((await guardado(p, "stats")).bolide.barlavento.played, 1);
  await p.locator('[data-a="pausa"]').click(); assert.equal(await p.locator(".bo-capa h3").textContent(), "Em pausa"); await p.getByRole("button", { name: "Terminar" }).click();
  assert.equal(await p.locator(".bo-linha.eu span").textContent(), await p.evaluate(ms => Sala.gameById("bolide").pts(600000 - ms), M.melhor.ms)); assert.equal(await p.locator('.bo-linha[aria-checked="true"] b').textContent(), "Carlos do Clero", "a seguir persegue-se o próximo");
  await p.evaluate(() => Sala.showRanking("bolide")); assert.match(await p.locator("#modal-body table").textContent(), /Volta.*1:\d\d\.\d{3}/); await p.getByRole("button", { name: "Estatísticas", exact: true }).click(); assert.match(await p.locator("#modal-body .st-grid").textContent(), /Voltas1Melhor1:\d\d\.\d{3}/); await p.evaluate(() => Sala.modal.close(true));
  await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="bolide"]').waitFor(); assert.match(await p.locator('.mn-tile[data-g="bolide"]').textContent(), /Bronze/); assert.equal(await p.evaluate(() => document.documentElement.className.includes("bo-") || !!document.querySelector(".bo")), false);
  assert.deepEqual(erros, []); await c.close();
});

test("deitado: dois dedos ao mesmo tempo, pausa e continuar, câmara, teclado e rodar o ecrã", async () => {
  const { p, c, erros } = await abre({ deitado: true, guardado: { bolide: { opc: { ajuda: "normal", rival: "<b>", volante: 3 }, melhor: "x", escala: -4 } } }); assert.equal(await p.locator(".bo").getAttribute("data-lado"), "largo");
  await p.getByRole("button", { name: "Arrancar" }).click(); assert.equal((await avanca(p, 560, 0)).modo, "corre"); assert.deepEqual(await p.evaluate(() => [J().C.piso, Math.abs(J().C.d + 3.6) < 1]), [0, true], "quem não toca em nada segue direito pela reta fora");
  const cdp = await c.newCDPSession(p), dedos = (type, l) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: l.map(([id, x, y]) => ({ id, x, y })) }), espera = f => p.waitForFunction(f, null, { timeout: 20000 });
  await dedos("touchStart", [[1, 150, 290]]); await dedos("touchMove", [[1, 190, 290]]); await espera(() => J().C.vol > .3); await dedos("touchStart", [[1, 190, 290], [2, 750, 300]]); await espera(() => J().C.tr > .9 && J().C.vol > .3); await dedos("touchEnd", []); await espera(() => J().C.tr === 0 && Math.abs(J().C.vol) < .12);
  await p.keyboard.press("Escape"); assert.equal(await p.evaluate(() => J().modo), "pausa"); const d = await p.evaluate(() => J().C.dist); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => J().C.dist), d, "em pausa nada anda");
  await p.getByRole("button", { name: "Continuar" }).click(); await espera(() => J().modo === "corre"); await p.keyboard.press("c"); assert.equal(await p.locator(".bo").getAttribute("data-camara"), "cabina"); await p.keyboard.down("ArrowLeft"); await espera(() => J().C.vol < -.2); await p.keyboard.up("ArrowLeft");
  await p.setViewportSize({ width: 375, height: 812 }); await p.locator('.bo[data-lado="alto"]').waitFor(); assert.ok(await p.evaluate(() => { const q = document.querySelector(".bo-tela"); return q.height > q.width && document.documentElement.scrollWidth <= innerWidth; }));
  await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="bolide"]').waitFor(); assert.deepEqual(erros, []); await c.close();
});

test("sair enquanto carrega não deixa nada para trás", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { "seenHelp:bolide": true } }); abertas.push(c); await semPintar(p); await p.evaluate(() => { location.hash = "#/bolide"; }); await p.locator(".bo-carrega").waitFor(); await p.evaluate(() => { location.hash = ""; }); await p.waitForFunction(() => !document.querySelector(".bo"), null, { timeout: 60000 });
  assert.equal(await p.evaluate(() => /bo-/.test(document.documentElement.className) || !!Sala.gameById("bolide").jogo()), false); await p.locator('.mn-tile[data-g="dobra"]').waitFor(); assert.deepEqual(erros, []); await c.close();
});
