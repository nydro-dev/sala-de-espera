/* Bólide: a física repete-se ao milésimo, fora da pista não se ganha tempo, o servidor só aceita voltas verdadeiras, e o jogo
   abre, corre, faz pausa e guarda a volta com o telemóvel de pé e deitado. */
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
import "../js/data/circuito-barlavento.js";
import "../js/data/circuito-linha.js";
import "../js/logic/bolide.js";
import { validar } from "../server/lib/validar.js";
import { caixa } from "../js/bolide/som.js";
import { Motor } from "../js/bolide/motor.js";
const B = globalThis.SalaLogica.bolide;
/* A física corre em todos os circuitos e acaba no primeiro, que é o que os outros testes usam. */
const emTodos = f => { for (const id of ["linha", "barlavento"]) f(B.usa(id), id); }; B.usa("barlavento");
let A; const abertas = []; before(async () => { A = await arranca(); }); after(() => A.fim()); afterEach(async () => { for (const c of abertas.splice(0)) await c.close(); });

/* Uma volta lançada do piloto automático, gravada como a app a grava. */
function volta(arte) {
  const c = B.lancado(), log = [], piso = new Set(); let e = null;
  while (!c.ms) { const m = B.piloto(c, arte), k = B.codigo(m); B.passo(c, m); piso.add(c.piso); if (e) log.push(k); else if (c.voltas) e = B.estado(c); }
  return { e, log: B.escreve(log), ms: c.ms, piso: [...piso] };
}

test("os pilotos da casa fazem os tempos anunciados, sem sair da pista, e a repetição dá o mesmo ao milésimo", () => {
  emTodos((P, id) => {
    let antes = 1e9; for (const p of P.pilotos) {
      const v = volta(p.arte), r = B.repetir(JSON.parse(JSON.stringify(v))), onde = p.nome + ", " + id; /* como se viesse guardada ou pela rede */
      assert.equal(v.ms, p.ms, onde); assert.equal(r.ms, p.ms, onde); assert.ok(v.piso.every(q => q < 2), onde + ": saiu da pista"); assert.ok(p.ms < antes); antes = p.ms;
      assert.ok(r.parciais.length === 2 && r.parciais[0] < r.parciais[1] && r.parciais[1] < r.ms);
    }
    assert.equal(P.pilotos.length, 4); assert.ok(volta(1).ms < P.pilotos.at(-1).ms, "o mais rápido da casa pode ser batido, " + id);
  });
});

test("a física só usa contas que dão os mesmos bits em todos os motores", () => {
  const t = fs.readFileSync("js/logic/bolide.js", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(t, /\*\*|Date|performance|Math\.(?!abs|ceil|floor|max|min|round|sqrt)\w+/);
  for (let k = -40; k < 40; k++) { const a = k * .157, y = .3 * k, x = 7 - k * .2; assert.ok(Math.abs(B.arco(y, x) - Math.atan2(y, x)) < 1e-9, "arco " + a); }
});

test("o carro entra logo na curva, também a travar, não foge e endireita-se mal se larga o volante", () => {
  const graus = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 57.3;
  for (const [v, trava, a25, a40] of [[27, 0, 5.5, 14], [27, .7, 5, 13], [45, 0, 4, 9.5], [70, 0, 2.2, 5]]) {
    const c = B.novo(150, 0, v), curso = () => Math.atan2(c.vz, c.vx), h = curso(), l = []; let foge = 0, vol = 0;
    for (let k = 0; k < 24; k++) { vol = Math.min(1, vol + .11); B.passo(c, B.comando(vol, 0, trava)); l.push(graus(curso() - h)); foge = Math.max(foge, graus(c.h - curso())); }
    const onde = `a ${v} m/s${trava ? ", a travar" : ""}: ${l[14].toFixed(1)} e ${l[23].toFixed(1)} graus, foge ${foge.toFixed(1)}`; assert.ok(l[14] > a25 && l[23] > a40, onde); assert.ok(foge < 7, onde);
    for (let k = 0; k < 24; k++) B.passo(c, B.comando(0, 0, 0)); assert.ok(Math.abs(c.r) < .06 && graus(c.h - curso()) < 1, "larga o volante e fica direito, " + onde);
  }
});

test("fora da pista nunca se trava, acelera ou vira melhor do que em cima dela", () => {
  emTodos((P, id) => { const vistos = new Set();
  for (let i = 0; i < P.n; i += 7) for (const lado of [-1, 1]) for (let f = 2.5; f < 30; f += 4) {
    const d = lado * (P.meia[i] + f), piso = B.solo(P, i, d); if (d > P.dir[i] - 2 || d < 2 - P.esq[i] || piso < 2 || vistos.has(piso + ":" + (i / 400 | 0))) continue; vistos.add(piso + ":" + (i / 400 | 0));
    for (const v of [15, 30, 50, 70, 88]) for (const m of [[0, 0, 1], [0, 1, 0], [1, .5, 0], [0, 0, 0]]) {
      const anda = (d, piso) => { const c = B.novo(i * P.ds, d, v); c.piso = piso; Object.assign(c, { vol: m[0], ac: m[1], tr: m[2] }); B.passo(c, B.comando(...m)); return c; }, na = anda(0, 0), fora = anda(d, piso);
      if (m[2]) assert.ok(fora.v >= na.v - 1e-9, `travar no chão ${piso} a ${v}, ${id}`); else assert.ok(fora.v <= na.v + 1e-9, `andar no chão ${piso} a ${v}`); assert.ok(Math.abs(fora.r) <= Math.abs(na.r) + 1e-9, `virar no chão ${piso} a ${v}`);
    }
  }
  assert.deepEqual([...new Set([...vistos].map(q => q[0]))].sort(), ["2", "3", "4"], id); });
});

test("um carro encostado ao muro ou perdido na gravilha consegue sempre voltar à pista", () => {
  emTodos((P, id) => { for (const passos of [60, 100, 140, 200]) {
    const c = B.lancado(); for (let k = 0; k < 900; k++) B.passo(c, B.piloto(c, .99)); for (let k = 0; k < passos; k++) B.passo(c, B.comando(0, 1, 0));
    for (let k = 0; k < 900; k++) B.passo(c, B.piloto(c, .9)); assert.ok(c.v > 10 && c.piso < 2 && !c.contra, passos + " passos em frente, " + id);
  } });
});

test("o servidor calcula o tempo da volta e recusa o que não bate certo", () => {
  const v = volta(.9), b = { jogo: "bolide", modo: "barlavento", tempo: Math.round(v.ms / 1000), ms: v.ms, e: v.e, log: v.log }, erro = o => validar({ ...b, ...o }, "2026-12-23").erro;
  const r = validar(b, "2026-12-23"); assert.equal(r.pontos, 600000 - v.ms); assert.equal(r.tempo, Math.round(v.ms / 1000)); assert.match(r.tab, /^barlavento:\w{8,}$/); assert.equal(validar({ ...b, tempo: 1 }, "2026-12-23").tempo, r.tempo, "o tempo do aparelho não conta");
  assert.equal(erro({ ms: v.ms - 1 }), "versão"); assert.equal(erro({ log: v.log.slice(0, -40) }), "volta"); assert.equal(erro({ log: v.log + "AA" }), "volta"); assert.equal(erro({ modo: "dia" }), "jogo"); assert.match(erro({ modo: "linha" }), /^(volta|versão)$/, "a volta de um circuito não serve no outro");
  for (const log of [null, 7, "", "á", ["AA"], "__".repeat(9000), "AA".repeat(20000)]) assert.equal(erro({ log }), "volta");
  /* O estado de partida tem de ser um carro na meta: nem mais à frente, nem mais depressa do que ele anda, nem com lixo. */
  const com = (k, q) => v.e.map((w, j) => j === k ? q : w);
  for (const e of [null, [], {}, com(0, v.e[0] + 30), com(3, v.e[3] * 1.3), com(3, -v.e[3]), com(5, 9), com(6, 2), com(2, NaN), com(2, "1"), com(9, null)]) assert.equal(erro({ e }), "volta", JSON.stringify(e));
});

test("a caixa passa por todas as mudanças, uma de cada vez, e mantém o motor nas rotações altas", () => {
  emTodos((P, id) => { const cx = caixa(), c = B.lancado(), mud = new Set(); let trocas = 0, n = 0, altas = 0; cx.poe(c.v); assert.ok(cx.mud > 5, "a partida é lançada");
  while (!c.ms) { B.passo(c, B.piloto(c, .93)); const antes = cx.mud, t = cx.anda(c, 1 / 60); assert.equal(cx.mud - antes, t); assert.ok(cx.rpm > 4000 && cx.rpm <= 12300, cx.mud + " a " + cx.rpm); assert.ok(cx.luzes >= 0 && cx.luzes <= 1 && cx.cheio > 0 && cx.cheio <= 1); if (t) trocas++; if (c.voltas) mud.add(cx.mud); if (c.ac > .9) { n++; if (cx.rpm > 9000) altas++; } }
  assert.ok(trocas > 30 && trocas < 80, trocas + " trocas, " + id); assert.ok(mud.size > 5 && Math.max(...mud) === 8, [...mud].join()); assert.ok(altas > n * .85, `a fundo, ${Math.round(100 * altas / n)}% do tempo acima das 9000, ${id}`); });
});

/* Põe o motor a trabalhar e devolve um segundo de som, já assente. */
function trabalha(rpm, carga, v, o = {}) {
  const sr = 48000, m = new Motor(sr), x = new Float64Array(sr), e = new Float32Array(128), d = new Float32Array(128); let pico = 0; if (o.certo) { m.acaso = () => 0; Object.defineProperty(m, "ft", { get: () => 0, set() {} }); } /* sem acasos e sem o assobio do turbo, que tem nota própria */
  m.recebe([rpm, carga, o.trava || 0, v, 0, o.rolo || 0, 0, o.brita || 0, o.dentro || 0, o.motor ?? 1, 0]);
  for (let i = -sr / 2 & ~127; i < sr; i += 128) { m.enche(e, d, 128); for (let j = 0; j < 128; j++) { pico = Math.max(pico, Math.abs(e[j]), Math.abs(d[j])); if (!(pico <= 1)) throw new Error("o som rebentou: " + e[j]); if (i + j >= 0 && i + j < sr) x[i + j] = (e[j] + d[j]) / 2; } }
  const meio = x.reduce((s, q) => s + q, 0) / sr; return { x, sr, pico, forca: x.reduce((s, q) => s + (q - meio) ** 2, 0) / sr };
}
const dB = (a, b) => 10 * Math.log10(a / b);

test("o motor tem as riscas de um V6 turbo, limpas e sem ficarem abafadas", () => {
  /* Assim o som repete-se a cada duas voltas do motor, f vezes por segundo: o que não for múltiplo de f é serrilha. */
  const f = 97, { x, sr, forca } = trabalha(f * 120, 1, 0, { certo: true }), g = [0]; let toda = 0, alta = 0;
  for (let k = 1; k * f < sr / 2; k++) { const w = 2 * Math.PI * k * f / sr; let r = 0, q = 0; for (let i = 0; i < sr; i++) { r += x[i] * Math.cos(w * i); q += x[i] * Math.sin(w * i); } g[k] = 2 * (r * r + q * q) / sr / sr; toda += g[k]; if (k * f > 3200) alta += g[k]; }
  const maior = Math.max(...g), diz = g.slice(0, 31).map(a => Math.round(dB(a, maior))).join(" "); assert.ok([3, 6, 9].every(k => dB(g[k], maior) > -9), diz); assert.ok(dB(g[12], maior) < -16, "falta-lhe sempre a quarta risca, " + diz);
  assert.ok(dB(Math.abs(forca - toda) + 1e-15, forca) < -50, `serrilha a ${dB(Math.abs(forca - toda), forca).toFixed(1)} dB`); assert.ok(dB(alta, toda) > -17, `agudos a ${dB(alta, toda).toFixed(1)} dB`);
});

test("o motor baixa quando se levanta o pé, cala-se nas opções, e nada estala as colunas", () => {
  const fundo = trabalha(10800, 1, 80), solto = trabalha(10800, 0, 80), d = dB(fundo.forca, solto.forca); assert.ok(d > 4 && d < 16, `com o pé em baixo mais ${d.toFixed(1)} dB`); assert.ok(dB(trabalha(10800, 1, 80, { motor: 0 }).forca, fundo.forca) < -10, "sem motor fica só o vento");
  for (const o of [{ dentro: 1 }, { rolo: 1 }, { brita: 1, dentro: 1 }, { trava: 1 }]) assert.ok(trabalha(9000, 1, 60, o).pico <= .9, JSON.stringify(o));
  const m = new Motor(48000), e = new Float32Array(128); m.recebe([NaN, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]); m.enche(e, e, 128); assert.ok(e.every(Number.isFinite), "um número estragado não o cala para sempre");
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

/* Escolhe outro circuito no menu e espera que fique montado. */
const escolhe = async (p, id) => { await p.locator(`[data-pista="${id}"]`).click(); await p.locator(`.bo[data-modo="menu"] [data-pista="${id}"][aria-checked="true"]`).waitFor({ timeout: 90000 }); };

/* Pinta uma imagem a sério e conta as cores diferentes que lá estão. */
const cores = p => p.evaluate(() => {
  const { s, C } = J(), q = document.createElement("canvas"), x = q.getContext("2d"), v = new Set(); q.width = 30; q.height = 60; window.pinta = true; s.desenha(C, 0, [], null); window.pinta = false;
  x.drawImage(document.querySelector(".bo-tela"), 0, 0, 30, 60); const d = x.getImageData(0, 0, 30, 60).data; for (let i = 0; i < d.length; i += 4) v.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return v.size;
});

/* Onde está a câmara, a contar do carro: metros para trás, para o lado e para cima. Vale para qualquer curva e qualquer volta. */
const camara = p => p.evaluate(() => { const { s, C } = J(), co = Math.cos(C.h), si = Math.sin(C.h); s.salta(); s.desenha(C, .6, [], null); const x = C.x - s.cam.position.x, z = C.z - s.cam.position.z; return [x * co + z * si, z * co - x * si, s.cam.position.y - s.eu.g.position.y]; });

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
  const [vx, vy, tx, ty, ax, ay] = await p.evaluate(() => [".bo-leme", ".bo-pedal.trava", ".bo-pedal.acel"].flatMap(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  await dedos("touchStart", [[1, vx, vy]]); await dedos("touchMove", [[1, vx + 40, vy]]); await espera(() => J().C.vol > .3 && J().C.ac === 0); await dedos("touchStart", [[1, vx + 40, vy], [2, tx, ty]]); await espera(() => J().C.tr > .9 && J().C.vol > .3); await dedos("touchMove", [[1, vx + 40, vy], [2, ax, ay]]); await espera(() => J().C.ac > .9 && J().C.tr === 0 && J().C.vol > .3); await dedos("touchEnd", []); await espera(() => J().C.ac === 0 && J().C.tr === 0 && Math.abs(J().C.vol) < .12);
  await p.keyboard.press("Escape"); assert.equal(await p.evaluate(() => J().modo), "pausa"); const d = await p.evaluate(() => J().C.dist); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => J().C.dist), d, "em pausa nada anda");
  await p.getByRole("button", { name: "Continuar" }).click(); await espera(() => J().modo === "corre"); for (const q of ["halo", "cabina", "longe", "halo"]) { await p.keyboard.press("c"); assert.equal(await p.locator(".bo").getAttribute("data-camara"), q); assert.equal(await p.locator(".bo-vel").isVisible(), q !== "cabina", "na cabina a velocidade está no volante, " + q); } { const [atras, lado, cima] = await camara(p); assert.ok(Math.abs(atras + .5) < .08 && Math.abs(lado) < .05 && Math.abs(cima - .985) < .06, "a câmara do halo vai presa por cima dele: " + [atras, lado, cima]); } await p.keyboard.down("ArrowLeft"); await espera(() => J().C.vol < -.2); await p.keyboard.up("ArrowLeft");
  await p.setViewportSize({ width: 375, height: 812 }); await p.locator('.bo[data-lado="alto"]').waitFor(); assert.ok(await p.evaluate(() => { const q = document.querySelector(".bo-tela"); return q.height > q.width && document.documentElement.scrollWidth <= innerWidth; }));
  await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="bolide"]').waitFor(); assert.deepEqual(erros, []); await c.close();
});

/* Um iPhone tem o entalhe e a barra do sistema a comer as margens (c: cima, d: direita, b: baixo, e: esquerda), e roda-se a meio da corrida. */
const TELEMOVEIS = [[852, 393, 0, 59, 21, 59], [393, 852, 59, 0, 34, 0], [667, 375, 0, 0, 0, 0], [375, 553, 0, 0, 0, 0], [932, 430, 0, 59, 21, 59], [360, 640, 24, 0, 0, 0], [568, 320, 0, 0, 0, 0], [320, 568, 20, 0, 0, 0]];
test("carrega-se no que se vê: cada comando desenhado faz o que mostra, em todos os telemóveis, de pé e deitado, dos dois lados e de todas as maneiras de virar", async () => {
  const { p, c, erros } = await abre({}), cdp = await c.newCDPSession(p), toque = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ id: 1, x, y }] });
  await p.getByRole("button", { name: "Arrancar" }).click(); await avanca(p, 560, 0); const faltas = [], vistos = {};
  for (const [width, height, top, right, bottom, left] of TELEMOVEIS) {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } }); await p.setViewportSize({ width, height }); await p.locator(`.bo[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor();
    for (const mao of ["esquerda", "direita"]) for (const volante of ["polegar", "botoes", "inclinar"]) for (const ajuda of ["manual", "normal", "facil"]) {
      const l = await p.evaluate(o => { J().usa(o); return [...document.querySelectorAll(".bo-leme, .bo-setas b, .bo-pedal, .bo-vel, .bo-mapa, .bo-bts")].map(n => { const r = n.getBoundingClientRect(); return { nome: n.className.replace(/bo-pedal | on/g, ""), x: r.left, y: r.top, w: r.width, h: r.height }; }).filter(r => r.w); }, { mao, volante, ajuda });
      const onde = [width + "x" + height, mao, volante, ajuda].join(" "), pontos = [], dedo = l.filter(r => /leme|^[ed]$|trava|acel/.test(r.nome));
      for (const r of l) { if (r.x < left || r.y < top || r.x + r.w > width - right || r.y + r.h > height - bottom) faltas.push(onde + ": " + r.nome + " sai do ecrã"); for (const q of l) if (q !== r && r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h) faltas.push(onde + ": " + r.nome + " por cima de " + q.nome); }
      /* a inclinar não há botões: metade do ecrã para cada pedal, ou o ecrã todo para o travão quando o carro acelera sozinho */
      if (volante === "inclinar") { assert.deepEqual(dedo, [], onde + ": sem botões"); for (const y of [.3, .6, .95]) for (const x of [.04, .3, .48, .52, .7, .96]) pontos.push([ajuda === "manual" && x > .5 ? "acel" : "trava", width * x, height * y]); }
      else for (const r of dedo) if (r.nome === "bo-leme") pontos.push(["e", r.x + 16, r.y + r.h / 2], ["d", r.x + r.w - 16, r.y + r.h / 2]); else { assert.ok(r.w >= 48 && r.h >= 48, onde + ": " + r.nome + " pequeno demais"); for (const [fx, fy] of [[.5, .5], [.03, .03], [.97, .97]]) pontos.push([r.nome, r.x + r.w * fx, r.y + r.h * fy]); }
      /* são milhares de toques: vão todos de uma vez, na própria página, para aquilo que estiver debaixo do dedo */
      const deu = await p.evaluate(l => l.map(([, x, y]) => { const n = document.elementFromPoint(x, y), vai = q => n.dispatchEvent(new PointerEvent(q, { pointerId: 7, pointerType: "touch", clientX: x, clientY: y, bubbles: true })); vai("pointerdown"); for (let k = 0; k < 20; k++) J().pede(); const m = { ...J().pede() }; vai("pointerup"); return m; }), pontos);
      deu.forEach((m, k) => { const [nome, x, y] = pontos[k], fez = { e: m.vol < 0, d: m.vol > 0, trava: m.tr > .9 && m.ac < .1, acel: m.ac > .9 && m.tr < .1 }[nome]; vistos[nome] = (vistos[nome] || 0) + 1; if (!fez) faltas.push(onde + ": " + nome + " em " + Math.round(x) + "," + Math.round(y) + " deu " + JSON.stringify(m)); });
    }
  }
  assert.deepEqual(faltas, []); assert.deepEqual(Object.keys(vistos).sort(), ["acel", "d", "e", "trava"]);
  /* um dedo que escorrega de um pedal para o outro muda de pedal, e o polegar em cheio no volante não vira nada até escorregar */
  const onde = await p.evaluate(() => { J().usa({ mao: "esquerda", volante: "polegar", ajuda: "manual" }); return [".trava", ".acel", ".bo-leme"].map(s => { const r = document.querySelector((s === ".bo-leme" ? "" : ".bo-pedal") + s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); }), agora = () => p.evaluate(() => ({ ...J().pede() }));
  await toque("touchStart", ...onde[0]); assert.equal((await agora()).tr, 1); await toque("touchMove", ...onde[1]); const m = await agora(); assert.deepEqual([m.tr, m.ac], [0, 1]); await toque("touchEnd");
  await toque("touchStart", onde[2][0] + 6, onde[2][1]); assert.ok(Math.abs((await agora()).vol) < .12); await toque("touchMove", onde[2][0] + 56, onde[2][1]); assert.ok((await agora()).vol > .4); await toque("touchEnd"); assert.deepEqual(erros, []);
});

/* O menu, a pausa e a dica das primeiras voltas em todos os ecrãs, dos mais pequenos ao computador. Com o entalhe de lado, o botão do segundo circuito ficava escondido atrás do painel. */
const ECRAS = [...TELEMOVEIS, [740, 360, 0, 0, 0, 0], [812, 375, 0, 50, 21, 50], [852, 342, 0, 59, 21, 59], [874, 402, 0, 62, 21, 62], [956, 440, 0, 62, 21, 62], [600, 450, 0, 0, 0, 0], [1366, 768, 0, 0, 0, 0], [375, 812, 50, 0, 34, 0], [360, 800, 0, 0, 0, 0], [440, 956, 62, 0, 34, 0]];
test("cabe tudo: os circuitos, os tempos e os botões veem-se inteiros em todos os ecrãs, e a dica das primeiras voltas não tapa nada", async () => {
  const volta = medalha => ({ medalha, melhor: { ms: 86543, parciais: [27000, 55000] } }), { p, c, erros } = await abre({ guardado: { bolide: { pista: "linha", ...volta("Prata"), pistas: { linha: volta("Bronze") } } } }), cdp = await c.newCDPSession(p), faltas = [];
  const percorre = async (fase, ve) => { for (const [width, height, top, right, bottom, left] of ECRAS) {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } }); await p.setViewportSize({ width, height }); await p.locator(`.bo[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor();
    await p.evaluate(() => new Promise(f => { let k = 0; const g = () => ++k > 4 ? f() : requestAnimationFrame(g); g(); })); for (const x of await p.evaluate(ve, { x: left, y: top, X: width - right, Y: height - bottom, deitado: width > height })) faltas.push(`${fase} ${width}x${height}: ${x}`);
  } };
  const painel = e => {
    const f = [], q = s => [...document.querySelectorAll(s)].filter(n => n.offsetWidth), r = n => n.getBoundingClientRect(), nome = n => n.querySelector("span, b") && !n.closest(".bo-modos") ? n.querySelector("span, b").textContent : n.textContent || n.getAttribute("aria-label"), toca = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const lado = r(q(".bo-lado")[0]), circuitos = q(".bo-pistas button"), botoes = q(".bo-modos button, .bo-linha, .bo-acoes .btn"), rola = q(".bo-painel")[0], cabe = rola.scrollHeight <= rola.clientHeight + 1;
    for (const n of [...circuitos, ...botoes]) { const b = r(n); if (b.left < e.x - 1 || b.right > e.X + 1) f.push(nome(n) + " sai para o lado"); if (n.scrollWidth > n.clientWidth + 2 || [...n.querySelectorAll("b")].some(t => t.scrollWidth > t.clientWidth)) f.push(nome(n) + " com o texto cortado");
      /* de pé, num ecrã muito baixo, a lista corre por trás dos botões, que ficam sempre à vista */
      if (b.top < e.y - 1 || b.bottom > e.Y + 1 && (cabe || !n.matches(".bo-linha"))) f.push(nome(n) + " sai em altura"); for (const t of q(".topbar .icon-btn")) if (toca(b, r(t))) f.push(nome(n) + " por baixo de um botão do canto"); }
    for (const n of circuitos) { if (e.deitado && r(n).right > lado.left) f.push(nome(n) + " atrás do painel"); if (r(n).height < 44) f.push(nome(n) + " baixo demais para o dedo"); } if (!e.deitado || circuitos.length) for (const t of q(".topbar .icon-btn")) if (toca(r(q(".bo-capa h3")[0]), r(t))) f.push("o título por baixo de um botão do canto"); return f;
  };
  await percorre("menu", painel); assert.equal(await p.locator(".bo-pistas button").count(), 2); await p.getByRole("button", { name: "Arrancar" }).click(); await avanca(p, 400, 0);
  await percorre("corrida", e => {
    const f = [], dica = document.querySelector(".bo-dica"), dif = document.querySelector(".bo-dif"), r = n => n.getBoundingClientRect(), toca = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; dif.textContent = "+2.34";
    for (const [volante, texto] of [["polegar", "Desliza o polegar para virar. Carrega no travão para travar: o carro acelera sozinho."], ["inclinar", "Inclina o telemóvel para virar. Carrega na metade esquerda do ecrã para travar e na direita para acelerar."]]) for (const mao of ["esquerda", "direita"]) {
      J().usa({ volante, mao, ajuda: "manual" }); dica.textContent = texto; const b = r(dica); if (b.left < e.x || b.right > e.X) f.push("a dica sai do ecrã");
      for (const n of document.querySelectorAll(".bo-rel, .bo-dif, .bo-mapa, .bo-vel, .bo-bts, .bo-leme, .bo-pedal, .bo-metade span")) if (n.offsetWidth && toca(b, r(n))) f.push(`a dica (${volante}, ${mao}) tapa ${n.className}`);
    } for (const s of [".bo-rel", ".bo-bts"]) if (toca(r(dif), r(document.querySelector(s)))) f.push("a diferença por cima de " + s); return f;
  });
  await p.evaluate(() => J().usa({ volante: "polegar", mao: "esquerda", ajuda: "manual" })); await p.keyboard.press("Escape"); await p.locator('.bo[data-modo="pausa"]').waitFor(); await percorre("pausa", painel); assert.deepEqual(faltas, []); assert.deepEqual(erros, []); await c.close();
});

/* Rui, 23/12/2026: "the motion sickness, it's horrible. The screen shake when you go over something, or you slow down, or you brake." Isto não pode voltar.
   Mede-se, em píxeis de ecrã e de uma imagem para a outra, quanto muda o andamento da câmara: a virar com a pista não treme, aos solavancos treme. */
test("a imagem não treme: numa volta inteira, a travar, nas bermas e fora da pista, no telemóvel e no computador, a câmara nunca dá saltos", async () => {
  const { p, erros } = await abre({}), pior = {};
  for (const [width, height, pista = "barlavento"] of [[393, 852], [852, 393], [1366, 768], [852, 393, "linha"]]) {
    if (pista !== "barlavento") await escolhe(p, pista); await p.setViewportSize({ width, height }); await p.locator(`.bo[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor();
    Object.assign(pior, await p.evaluate(() => {
      const { s, P, parte, menu } = J(), B = SalaLogica.bolide, o = {}; s.r.render = () => {}; parte(); menu();
      for (const cam of ["longe", "halo", "cabina"]) for (const fora of [false, true]) {
        const c = B.lancado(), l = []; let antes = null, muda = null, k = 0; while (fora && c.dist < 540) B.passo(c, B.piloto(c, .92)); s.muda(cam); s.salta();
        for (; k < (fora ? 900 : 5600) && c.dist < P.L - 46; k++) { /* fora da pista, até ao muro, que é a única coisa que pode abanar a imagem */
          B.passo(c, fora ? B.comando(0, .5, 0) : B.piloto(c, .92)); if (c.bate) break; s.desenha(c, 1 / 60, null, null, false); const e = s.cam.matrixWorld.elements, agora = [Math.atan2(-e[10], -e[8]), Math.asin(-e[9])], d = antes && [Math.atan2(Math.sin(agora[0] - antes[0]), Math.cos(agora[0] - antes[0])), agora[1] - antes[1]];
          if (muda && k > 40) l.push([0, 1].map(q => Math.abs(d[q] - muda[q]) * 57.3 * innerHeight / s.cam.fov)); antes = agora; muda = d;
        }
        /* para os lados e para cima e para baixo: quase sempre (95%) e no pior momento */
        o[P.nome + " " + innerWidth + " " + cam + (fora ? " fora" : "")] = [0, 1].flatMap(q => { const x = l.map(y => y[q]).sort((a, b) => a - b); return [x[Math.floor(x.length * .95)], x.at(-1)]; }).map(x => +x.toFixed(2));
      } return o;
    }));
  }
  for (const k in pior) { const [l95, l1, a95, a1] = pior[k], f = / fora/.test(k) ? 2 : 1; assert.ok(l95 < .6 * f && l1 < 1.6 * f && a95 < .15 * f && a1 < .4 * f, k + ": " + JSON.stringify(pior)); }
  /* a hora que o navegador dá a cada imagem vem aos soluços: o jogo alisa-a, sem perder nem ganhar tempo, e uma imagem atrasada pelo meio não o baralha */
  const [antes, depois, falta] = await p.evaluate(() => { const { compasso } = J(); compasso(.1); for (let k = 0; k < 200; k++) compasso(1 / 60); compasso(.1); /* parte sempre do mesmo sítio, seja qual for o ritmo a que a página vinha */ let t = 0, u = 0, e = 0, a = 0, d = 0, x = null, s = 7; for (let k = 0; k < 1500; k++) { s = s * 16807 % 2147483647; const novo = (s / 2147483647 - .5) * .003, cru = k === 30 ? .031 : k === 31 ? .0025 : 1 / 60 + novo - e, q = compasso(cru); e = novo; t += cru; u += q; if (k > 60) { a += Math.abs(cru - x[0]); d += Math.abs(q - x[1]); } x = [cru, q]; } return [a, d, Math.abs(t - u)]; });
  assert.ok(depois < antes / 6 && falta < .004, [antes, depois, falta].join(" ")); assert.deepEqual(erros, []);
});

test("as asas abrem sozinhas nas duas zonas de cada circuito, fecham mal se trava, e a luz DRS acende com elas", async () => {
  const { p, erros } = await abre({}), asas = () => p.evaluate(() => {
    const { s, P } = J(), B = SalaLogica.bolide, c = B.lancado(), o = []; s.r.render = () => {}; let antes = false; while (!c.ms) { B.passo(c, B.piloto(c, .93)); s.desenha(c, 1 / 60, null, null, false); if (s.asa !== antes) { antes = s.asa; o.push([antes, Math.round(c.dist + c.voltas * P.L), c.tr > .1]); } } return o; });
  /* à chegada, na reta da meta, até travar para a primeira curva; numa reta de dentro, até à travagem seguinte; e outra vez a chegar à meta */
  for (const [id, L, ...onde] of [["linha", 4183, 453, 1735, 2057, 3860], ["barlavento", 4646, 590, 1372, 1615, 4584]]) {
    await escolhe(p, id); const l = await asas(); assert.deepEqual(l.map(x => x[0]), [true, false, true, false, true], id + JSON.stringify(l)); onde.forEach((q, k) => assert.ok(Math.abs(l[k + 1][1] - L - q) < 45, id + ", " + q + ": " + JSON.stringify(l))); assert.ok(l[1][2] && l[3][2], "fecham por se ter travado, " + id);
  }
  await p.getByRole("button", { name: "Arrancar" }).click(); await avanca(p, 560, .93); await p.locator(".bo.drs").waitFor(); assert.equal(await p.locator(".bo-vel strong").textContent(), "DRS"); assert.ok(await p.evaluate(() => { const r = document.querySelector(".bo-vel strong").getBoundingClientRect(); return r.left > 0 && r.right < innerWidth; }));
  await avanca(p, 330, .93); await p.waitForFunction(() => !document.querySelector(".bo.drs")); assert.deepEqual(erros, []);
});

/* O que já se tinha antes de haver dois circuitos é do primeiro e lá fica. */
test("dois circuitos: cada um tem a sua volta, a sua medalha e o seu ranking, e o jogo reabre naquele em que se esteve", async () => {
  const { p, c, erros } = await abre({ guardado: { bolide: { pedais: 2, vezes: 5, medalha: "Prata", melhor: { ms: 84321, parciais: [27000, 55000] }, opc: { luz: "dia" } }, rank: { "bolide:barlavento": [{ name: "Tu", score: 600000 - 84321, time: 84, date: 1 }] } } }), marcada = () => p.locator('[data-pista][aria-checked="true"]').textContent(), eu = () => p.locator(".bo-linha.eu span").textContent();
  assert.deepEqual([await marcada(), await eu(), await p.locator('[data-pista="barlavento"] i').getAttribute("aria-label"), await p.locator('[data-pista="linha"] i').count()], ["Barlavento", "1:24.321", "Medalha: prata", 0]);
  await escolhe(p, "linha"); assert.equal(await eu(), "sem tempo"); assert.match(await p.locator(".bo-dados").textContent(), /^4,183 km, 13 curvas e \d+ m de desnível$/); assert.deepEqual(await p.locator(".bo-linha span").allTextContents(), ["1:11.899", "1:14.014", "1:20.654", "1:29.447", "sem tempo"]);
  await p.getByRole("button", { name: "Arrancar" }).click(); await avanca(p, 6200, .84); assert.ok(await cores(p) > 20, "a imagem tem céu, pista e carro"); const M = await guardado(p, "bolide"), v = await guardado(p, "bolide:volta:linha"), { melhor, medalha } = M.pistas.linha;
  assert.ok(melhor.ms > 80654 && melhor.ms < 89447, JSON.stringify(M)); assert.equal(medalha, "Bronze"); assert.deepEqual([M.melhor.ms, M.medalha, M.pista], [84321, "Prata", "linha"], "o primeiro circuito fica como estava"); assert.equal(await guardado(p, "bolide:volta"), null);
  B.usa("linha"); assert.equal(B.repetir(v).ms, melhor.ms, "a volta guardada repete-se fora do browser"); B.usa("barlavento"); const r = B.repetir(v); assert.ok(!r || r.ms !== melhor.ms, "e só naquele circuito");
  const rank = await guardado(p, "rank"); assert.deepEqual([rank["bolide:linha"][0].score, rank["bolide:barlavento"].length], [600000 - melhor.ms, 1]); assert.equal((await guardado(p, "stats")).bolide.linha.played, 1);
  await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="bolide"]').waitFor(); const tile = await p.locator('.mn-tile[data-g="bolide"]').textContent(); assert.match(tile, /Linha: 1:2\d\.\d{3}/); assert.match(tile, /Bronze/);
  await p.evaluate(() => Sala.showRanking("bolide")); assert.match(await p.locator("#modal-body").textContent(), /Barlavento[\s\S]*Linha/); assert.match(await p.locator("#modal-body table").textContent(), /1:2\d\.\d{3}/); await p.evaluate(() => Sala.modal.close(true));
  await p.evaluate(() => { location.hash = "#/bolide"; }); await p.locator('.bo[data-modo="menu"]').waitFor({ timeout: 90000 }); assert.match(await marcada(), /^Linha/); assert.equal(await eu(), await p.evaluate(ms => Sala.gameById("bolide").pts(600000 - ms), melhor.ms)); await escolhe(p, "barlavento"); assert.equal(await eu(), "1:24.321"); assert.deepEqual(erros, []); await c.close();
});

test("o som do carro liga-se com as regras de segurança da página, e nas opções escolhe-se o volume de ouvido", async () => {
  /* quem tinha escolhido outro motor, quando os havia, fica com o de agora e sem restos da escolha */
  const { p, erros } = await abre({ guardado: { settings: { sala3d: "nao", theme: "light", anim: "always", sound: true }, bolide: { pedais: 2, vezes: 4, opc: { cilindros: "v10", luz: "dia" } } } }); await p.getByRole("button", { name: "Arrancar" }).click(); await p.waitForFunction(() => J().som && J().som.vivo); await avanca(p, 400, .93);
  await p.locator('[data-a="pausa"]').click(); await p.getByRole("button", { name: "Opções" }).click(); await p.getByRole("group", { name: "Volume do motor" }).getByRole("button", { name: "Baixo" }).click(); await p.waitForFunction(() => J().som.aProvar); await p.waitForFunction(() => !J().som.aProvar); /* ouve-se um bocado e cala-se */
  const { opc } = await guardado(p, "bolide"); assert.deepEqual([opc.motor, opc.luz, "cilindros" in opc], ["baixo", "dia", false]); assert.equal(await p.getByRole("group", { name: "Motor", exact: true }).count(), 0); await p.getByRole("button", { name: "Pronto" }).click();
  await p.getByRole("button", { name: "Continuar" }).click(); await p.waitForFunction(() => J().modo === "corre"); assert.equal(await p.evaluate(() => J().som.aProvar), false); await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="bolide"]').waitFor(); await p.waitForTimeout(300);
  await p.evaluate(() => { location.hash = "#/bolide"; }); await p.getByRole("button", { name: "Arrancar" }).click(); await p.waitForFunction(() => J().som && J().som.vivo); assert.deepEqual(erros, []); /* e outra vez, ao voltar ao jogo */
});

test("os comandos de origem: dois pedais no telemóvel, e no computador o carro acelera sozinho; quem já jogava muda com eles", async () => {
  const { p } = await abre({ guardado: { bolide: { vezes: 9, opc: { ajuda: "normal", mao: "esquerda", volante: "botoes", luz: "dia" } } } }); assert.deepEqual(await p.evaluate(() => { const { opc, M } = J(); return [opc.ajuda, opc.mao, opc.volante, opc.luz, M.vezes]; }), ["manual", "esquerda", "botoes", "dia", 0]);
  await p.getByRole("button", { name: "Arrancar" }).click(); await p.getByText("Usa as setas para virar. Do outro lado tens o travão e o acelerador.").waitFor(); await p.locator('[data-a="pausa"]').click(); await p.getByRole("button", { name: "Opções" }).click();
  /* o iPhone pergunta se a página pode usar a inclinação; os browsers dos testes ora dizem que sim, ora que não */
  const inclinar = async r => { await p.evaluate(r => { DeviceOrientationEvent.requestPermission = async () => r; }, r); await p.getByRole("button", { name: "Inclinar" }).click(); };
  await inclinar("denied"); await p.getByText("Este aparelho não deixou usar a inclinação.").waitFor(); assert.equal((await guardado(p, "bolide")).opc.volante, "polegar"); await inclinar("granted"); await p.getByText("a metade esquerda do ecrã trava e a direita acelera").waitFor(); assert.equal((await guardado(p, "bolide")).opc.volante, "inclinar");
  const n = await abre({ guardado: { bolide: { pedais: 2, opc: { ajuda: "normal" } } } }); assert.equal(await n.p.evaluate(() => J().opc.ajuda), "normal", "depois de mudar, a escolha de cada um fica");
  const pc = await abre({ largura: 1280 }); assert.deepEqual(await pc.p.evaluate(() => [J().opc.ajuda, J().opc.mao]), ["normal", "esquerda"]);
});

test("sair enquanto carrega não deixa nada para trás", async () => {
  const { p, c, erros } = await pagina(A.b, A.url, { guardado: { "seenHelp:bolide": true } }); abertas.push(c); await semPintar(p); await p.evaluate(() => { location.hash = "#/bolide"; }); await p.locator(".bo-carrega").waitFor(); await p.evaluate(() => { location.hash = ""; }); await p.waitForFunction(() => !document.querySelector(".bo"), null, { timeout: 60000 });
  assert.equal(await p.evaluate(() => /bo-/.test(document.documentElement.className) || !!Sala.gameById("bolide").jogo()), false); await p.locator('.mn-tile[data-g="dobra"]').waitFor(); assert.deepEqual(erros, []); await c.close();
});
