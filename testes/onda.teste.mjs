/* Onda gigante: a física repete-se tal e qual, as cinco ondas surfam-se do princípio ao fim, não jogar não rende, o servidor só aceita ondas
   verdadeiras, e o jogo abre, surfa, cai, faz pausa e guarda a melhor onda com o telemóvel de pé e deitado.   node --test testes/onda.teste.mjs */
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
import { semPintar, guardado, TELEMOVEIS, ECRAS } from "./ajuda-bolide.mjs";
import "../js/data/onda.js";
import "../js/logic/onda.js";
import { validar } from "../server/lib/validar.js";
const B = globalThis.SalaLogica.onda, IDS = ["enseada", "laje", "cabo", "farol", "canhao"], emTodas = f => { for (const id of IDS) { B.usa(id); f(B.onda(), id); } };

/* ---------- Sem ecrã ---------- */
test("a física só usa contas que dão os mesmos bits em todos os motores", () => {
  const t = fs.readFileSync("js/logic/onda.js", "utf8").replace(/\/\*[\s\S]*?\*\//g, ""); assert.deepEqual([...new Set(t.match(/Math\.\w+/g))].sort(), ["Math.ceil", "Math.floor", "Math.round", "Math.sqrt"]); assert.doesNotMatch(t, /Date|performance|\*\*/);
});

test("a mesma onda dá sempre os mesmos pontos, mesmo depois de surfar outras", () => {
  const antes = IDS.map(id => { B.usa(id); const v = B.daCasa(.8); return [id, v.log, v.pts]; }); for (const [id, log, pts] of antes.reverse()) { B.usa(id); const r = B.repetir({ log }); assert.equal(r.erro, undefined, id); assert.equal(r.pts, pts, id); assert.ok(r.ms > 40000 && r.ms < 100000, id + " " + r.ms); }
});

test("todas as ondas se fazem inteiras, com tubos, e as medalhas sobem", () => {
  emTodas((P, id) => {
    const v = B.daCasa(.7); assert.ok(v.c.completa, id); assert.ok(v.c.tubos >= 1, id + ": tubos"); const m = P.casa.map(k => k.pts); assert.deepEqual([...m].sort((a, b) => a - b), m); assert.ok(v.pts > m[1], id + ": prata ao alcance"); assert.ok(v.pts < m[3], id + ": azulejo não é dado");
  });
});

test("não jogar não rende: joystick parado num sítio, com ou sem botão, não chega ao bronze", () => {
  emTodas((P, id) => { for (const lado of [0, 1, -1]) for (const bot of [0, 1, 40]) for (const d of [0, .3, -.3, 1, -1]) { const c = B.partida(); let k = 0; while (!c.fim && k++ < 7000) B.passo(c, B.comando(c.k & 1 ? lado : d, bot && c.k % bot < 5)); assert.ok(c.fim, id); assert.ok(c.pts < P.casa[0].pts, `${id}: ${d} ${lado} ${bot} deu ${c.pts}`); if (!lado && d === 0) assert.ok(c.completa, id + ": quem segue a direito chega ao fim"); } });
});

test("com comandos ao acaso nada rebenta: os números ficam finitos e a onda acaba", () => {
  let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  emTodas((P, id) => { for (let j = 0; j < 6; j++) { const c = B.partida(); let d = 0, m = false, k = 0; while (!c.fim) { if (k++ % 9 === 0) { d = r() * 4 - 2; m = r() < .3; } B.passo(c, B.comando(d, m)); assert.ok([c.x, c.f, c.ux, c.uq, c.xb, c.ang, c.pts, c.v].every(Number.isFinite) && c.f >= 0 && c.f <= 1, id); assert.ok(k < 7000, id); } } });
});

test("sem botão não há manobras, e o botão faz sempre a que lá está escrita", () => {
  emTodas((P, id) => {
    const sobeDesce = botao => { const c = B.partida(), feitas = new Set(); let d = -1, q = "", vez = 0; while (!c.fim) { if (d < 0 && c.f < .28) { d = 1; vez++; } else if (d > 0 && (c.f > .9 || c.uq <= 0 && c.f > .6)) d = -1; const lado = c.x - c.xb < .6 * P.H ? 1 : 0; q = B.qual(c); const faz = botao && !c.bt && q && (q === "cavada" || c.f > .8); B.passo(c, B.comando(c.k & 1 ? lado : d > 0 && vez % 2 && c.f > .6 ? .2 : d, faz)); if (c.ev) feitas.add(c.ev.tipo); if (faz && ["cavada", "tubo"].includes(q)) assert.equal(c.ev.tipo, q, id); } return { c, feitas }; };
    const sem = sobeDesce(false), com = sobeDesce(true); assert.deepEqual([...sem.feitas].filter(x => x !== "descida" && x !== "tubo"), [], id); assert.ok(com.feitas.has("cavada") && com.feitas.has("batida") && com.feitas.has("aereo"), id + ": " + [...com.feitas]); assert.ok(com.c.pts > 3 * sem.c.pts, id);
  });
});

test("travar aproxima da espuma e apontar para a frente foge dela", () => {
  emTodas((P, id) => { const d = lado => { const c = B.partida(); for (let k = 0; k < 240 && !c.fim; k++) B.passo(c, B.comando(c.k & 1 ? lado : 0, false)); return c.x - c.xb; }; assert.ok(d(-1) < d(0) - .3 * P.H && d(1) > d(0), id + ": " + [d(-1), d(0), d(1)].map(Math.round)); });
});

/* Uma pessoa de verdade decide com um quinto de segundo de atraso e carrega quase sempre a fundo. */
test("com o polegar atrasado e sem cuidado, a primeira onda perdoa e dá medalha", () => {
  B.usa("enseada"); const P = B.onda(); let ok = 0; const pts = [];
  for (let j = 0; j < 12; j++) { const c = B.partida(), h = []; let d = -1; while (!c.fim) { h.push([c.f, c.uq]); const [f, uq] = h[Math.max(0, h.length - 13 - j)]; if (d < 0 && f < .28 + j * .01) d = 1; else if (d > 0 && (f > .82 || uq <= 0 && f > .6)) d = -1; B.passo(c, B.comando(c.k & 1 ? 0 : d, d > 0 && f > .7 && c.k % 20 < 8)); } if (c.completa) ok++; pts.push(c.pts); }
  assert.ok(ok >= 10, "inteiras: " + ok); pts.sort((a, b) => a - b); assert.ok(pts[6] > P.casa[0].pts, pts.join(" "));
});

test("o servidor repete a onda e recusa o que não bate certo", () => {
  B.usa("cabo"); const v = B.daCasa(.9), b = { jogo: "onda", modo: "cabo", tempo: Math.round(v.c.t), pts: v.pts, log: v.log }, erro = o => validar({ ...b, ...o }, "2026-12-25").erro, r = validar(b, "2026-12-25");
  assert.equal(r.pontos, v.pts); assert.equal(r.tempo, Math.round(v.c.t)); assert.match(r.tab, /^cabo:\w{8,}$/); assert.equal(erro({ pts: v.pts + 1 }), "versão"); assert.equal(erro({ log: v.log.slice(0, -40) }), "onda"); assert.equal(erro({ log: v.log + "A" }), "onda"); assert.equal(erro({ modo: "dia" }), "jogo"); assert.match(erro({ modo: "laje" }), /^(onda|versão)$/, "uma onda só vale no sítio em que foi feita");
  for (const log of [null, 7, "", "á", ["AA"], {}, "_".repeat(900), "A".repeat(20000)]) assert.equal(erro({ log }), "onda"); const t = performance.now(); validar({ ...b, log: "P".repeat(B.LOG_MAX) }, "2026-12-25"); assert.ok(performance.now() - t < 1000, "o pior pedido não prende o servidor");
});

/* ---------- No browser ---------- */
let A; const abertas = []; before(async () => { A = await arranca(); }); after(() => A.fim()); afterEach(async () => { for (const c of abertas.splice(0)) await c.close(); });
async function abre(o = {}) {
  const { p, c, erros, pedidos } = await pagina(A.b, A.url, { ...o, guardado: { "seenHelp:onda": true, ...o.guardado } }); abertas.push(c); await semPintar(p); if (o.deitado) await p.setViewportSize({ width: 812, height: 375 });
  assert.deepEqual(pedidos.filter(u => /js\/onda\/|data\/onda|css\/onda|three/.test(u)), [], "nada do 3D antes de abrir o jogo"); await p.evaluate(() => { window.J = () => Sala.gameById("onda").jogo()._; location.hash = "#/onda"; }); await p.locator('.og[data-modo="menu"]').waitFor({ timeout: 90000 }); return { p, c, erros };
}
const avanca = (p, n, arte) => p.evaluate(([n, a]) => { J().avanca(n, a); return { modo: J().modo, pts: J().C.pts }; }, [n, arte]);
async function noEcra(p, cdp, [width, height, top, right, bottom, left]) { await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } }); await p.setViewportSize({ width, height }); await p.locator(`.og[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor(); }

test("de pé: menu, reboque, uma onda guardada, medalha, resultado, ranking e saída limpa", async () => {
  const { p, erros } = await abre(); assert.equal(await p.locator(".og").getAttribute("data-lado"), "alto"); assert.deepEqual(await p.locator(".og-tabela b").allTextContents(), ["Alda Mar Alto", "Tó Vagalhão", "Rita Maresia", "Zé Marola", "Tu"]); await p.getByRole("button", { name: "Surfar" }).click(); assert.equal(await p.evaluate(() => J().modo), "partida"); await p.locator(".og-conta b").first().waitFor();
  let r; for (let k = 0; k < 14; k++) { r = await avanca(p, 500, .8); if (r.modo === "fim") break; } assert.equal(r.modo, "fim"); assert.ok(await p.locator(".og-painel").isHidden(), "primeiro vê-se a onda acabar"); await p.locator(".og.resultado .og-painel").waitFor({ timeout: 30000 });
  const M = await guardado(p, "onda"), v = await guardado(p, "onda:passagem:enseada"), T = M.ondas.enseada; B.usa("enseada"); assert.equal(B.repetir(v).pts, T.melhor.pts, "a onda guardada repete-se fora do browser"); assert.equal(T.melhor.pts, r.pts); const g = B.onda().casa.filter(k => r.pts >= k.pts).pop(); assert.equal(T.medalha, g.medalha); assert.equal((await guardado(p, "rank"))["onda:enseada"][0].score, r.pts); assert.equal((await guardado(p, "stats")).onda.enseada.played, 1);
  const pts = await p.evaluate(n => Sala.fmtNum(n), r.pts); assert.equal(await p.locator(".og-capa h3").textContent(), pts); assert.match(await p.locator(".og-sub").textContent(), new RegExp("Medalha de " + g.medalha.toLowerCase() + ". Passaste " + g.nome));
  await p.getByRole("button", { name: "Outra vez" }).click(); assert.equal(await p.evaluate(() => J().fan.nome), "Tu"); await avanca(p, 60, .5); await p.locator('[data-a="pausa"]').click(); await p.getByRole("button", { name: "Terminar" }).click(); assert.equal(await p.evaluate(() => J().modo), "menu");
  await p.evaluate(() => Sala.showRanking("onda")); assert.match(await p.locator("#modal-body table").textContent(), new RegExp(pts)); await p.evaluate(() => Sala.modal.close(true)); await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="onda"]').waitFor(); assert.match(await p.locator('.mn-tile[data-g="onda"]').textContent(), new RegExp(g.medalha));
  assert.equal(await p.evaluate(() => document.documentElement.className.includes("og-") || !!document.querySelector(".og")), false); assert.deepEqual(erros, []);
});

test("cair: diz porquê, mostra a queda e deixa tentar outra vez", async () => {
  const { p, erros } = await abre({ parado: true }); await p.getByRole("button", { name: "Surfar" }).click(); await avanca(p, 1, 0); await p.keyboard.down("ArrowLeft"); await p.keyboard.down("ArrowDown"); const r = await avanca(p, 6000, 0); assert.equal(r.modo, "fim"); assert.equal(await p.evaluate(() => J().res.caiu), "espuma"); assert.equal(await p.locator(".og-aviso").textContent(), "A espuma apanhou-te.");
  await p.keyboard.up("ArrowLeft"); await p.keyboard.up("ArrowDown"); await p.locator(".og.resultado").waitFor({ timeout: 30000 }); assert.match(await p.locator(".og-dados").textContent(), /Para bronze, faltam/); await p.keyboard.press("Enter"); assert.equal(await p.evaluate(() => J().modo), "partida"); assert.deepEqual(erros, []);
});

test("deitado, com o que está guardado estragado: dois polegares, pausa, teclado e rodar o ecrã", async () => {
  const { p, c, erros } = await abre({ deitado: true, guardado: { onda: { opc: { comando: "setas", mao: 3, resposta: "<b>" }, ondas: { enseada: "x", laje: { melhor: { pts: -4 }, medalha: "<i>" } }, onda: "../x", escala: -4 }, "onda:passagem:enseada": { log: "zz" } } }); assert.equal(await p.locator(".og").getAttribute("data-lado"), "largo"); assert.equal(await p.evaluate(() => J().onda), "enseada");
  await p.getByRole("button", { name: "Surfar" }).click(); await avanca(p, 200, .8); await p.evaluate(() => { J().usa({}); J().avanca(0, 0); });
  /* pede() devolve o comando do passo seguinte; aqui juntam-se os dois meios: a altura e o lado */
  const cdp = await c.newCDPSession(p), dedos = (type, l) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: l.map(([id, x, y]) => ({ id, x, y })) }), pede = () => p.evaluate(() => { const C = J().C, k = C.k; for (let n = 0; n < 12; n++) J().pede(); C.k = 0; const v = J().pede().dir; C.k = 1; const h = J().pede().dir; C.k = k; return { v, h }; });
  await dedos("touchStart", [[1, 160, 200]]); await dedos("touchMove", [[1, 160, 245]]); let m = await pede(); assert.ok(m.v < -.4 && m.h === 0, "para baixo desce: " + JSON.stringify(m)); await dedos("touchMove", [[1, 172, 245]]); m = await pede(); assert.equal(m.h, 0, "o polegar um pouco torto não vira para o lado"); await dedos("touchMove", [[1, 160, 100]]); m = await pede(); assert.equal(m.v, 1); await dedos("touchMove", [[1, 160, 150]]); m = await pede(); assert.ok(m.v <= .4, "mudar de direção não espera que o dedo volte atrás");
  await dedos("touchMove", [[1, 60, 150]]); m = await pede(); assert.ok(m.h < -.8, "para o lado da espuma trava: " + JSON.stringify(m)); await dedos("touchMove", [[1, 260, 150]]); m = await pede(); assert.ok(m.h > .8, "para a frente foge");
  /* Entre dois pedidos do teste o jogo continua a andar, e às vezes fazia a manobra antes de se perguntar por ela: para-se enquanto se carrega no botão. */
  const bate = await p.evaluate(() => { J().para(); const C = J().C; Object.assign(C, { dentro: false, voa: 0, mt: 0, man: "", f: .85, min: .1, uq: 1, bt: false, t: 5, s: 5, dir: 0 }); J().avanca(0, 0); return document.querySelector(".og-mao span").textContent; }); assert.equal(bate, "Batida"); await dedos("touchStart", [[1, 260, 150], [2, 700, 300]]); assert.equal(await p.evaluate(() => J().pede().mao), true, "carregar no botão faz a manobra"); assert.equal(await p.evaluate(() => J().pede().mao), false, "e só uma"); await dedos("touchEnd", []); m = await pede(); assert.deepEqual(m, { v: 0, h: 0 });
  /* quadro() pede o quadro seguinte e cancela-o: guarda-se esse pedido e repete-se, para o jogo voltar a andar sozinho. */
  await p.evaluate(() => { const pede = window.requestAnimationFrame; let anda; window.requestAnimationFrame = f => { anda = f; return 0; }; J().quadro(0); window.requestAnimationFrame = pede; pede(anda); window.antes = J().C.x; }); await p.waitForFunction(() => J().C.x !== window.antes, null, { timeout: 20000 });
  await p.keyboard.press("Escape"); assert.equal(await p.evaluate(() => J().modo), "pausa"); const x = await p.evaluate(() => J().C.x); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => J().C.x), x, "em pausa nada anda"); await p.getByRole("button", { name: "Continuar" }).click(); await p.waitForFunction(() => J().modo === "corre", null, { timeout: 20000 });
  await p.keyboard.down("ArrowUp"); await p.keyboard.down("ArrowRight"); m = await pede(); assert.ok(m.v > .8 && m.h > .8, JSON.stringify(m)); await p.keyboard.up("ArrowUp"); await p.keyboard.up("ArrowRight"); await p.setViewportSize({ width: 375, height: 812 }); await p.locator('.og[data-lado="alto"]').waitFor(); assert.ok(await p.evaluate(() => { const q = document.querySelector(".og-tela"); return q.height > q.width && document.documentElement.scrollWidth <= innerWidth; })); assert.deepEqual(erros, []);
});

test("as cinco ondas abrem e desenham-se sem erros, nos dois sentidos", async () => {
  const { p, erros } = await abre(); for (const id of ["laje", "cabo", "farol", "canhao", "enseada"]) {
    await p.locator(`.og-ondas [data-onda="${id}"]`).click(); await p.waitForFunction(i => J().onda === i && J().modo === "menu", id, { timeout: 60000 }); assert.equal(await p.locator(".og").getAttribute("data-espelho"), ["laje", "farol"].includes(id) ? "sim" : "nao"); const diz = await p.locator(".og-dados").textContent();
    await p.getByRole("button", { name: "Surfar" }).click();
    /* para que lado do ecrã vai quem surfa: é para lá que o menu diz que a onda abre, e que o joystick foge da espuma */
    const vai = await p.evaluate(() => { const { s } = J(); let lado = 0; for (let k = 0; k < 8; k++) { J().avanca(50, .8); J().quadro(33); const { C } = J(), a = s.pos.clone(); a.x += 5; const [x, , d] = s.sitio(a); if (!C.caiu && d > 0) lado += Math.sign(x - s.sitio()[0]); } const frente = lado > 2 ? "direita" : lado < -2 ? "esquerda" : "?"; /* no tubo a câmara vai atrás e a frente é em frente: conta a maioria */ dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowRight" })); for (let q = 0; q < 30; q++) J().pede(); const { C } = J(), passo = C.k; C.k = 1; const h = J().pede().dir; C.k = passo; dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowRight" })); return { frente, foge: h > .8, trava: h < -.8 }; });
    assert.ok(diz.includes("abre para a " + vai.frente) && (vai.frente === "direita" ? vai.foge : vai.trava), `${id}: ${diz} ${JSON.stringify(vai)}`); const maus = await p.evaluate(() => { const f = []; for (let k = 0; k < 12 && (J().modo === "corre" || !k); k++) { J().avanca(300, .8); for (let i = 0; i < 25; i++) J().quadro(33); J().s.M.grupo.traverse(o => { if (o.geometry && !o.geometry.attributes.position.array.every(Number.isFinite)) f.push(k); }); const [x, y, d] = J().s.sitio(); if (J().modo === "corre" && !(d > 0 && x > 0 && x < innerWidth && y > 0 && y < innerHeight)) f.push("surfista fora do ecrã: " + [x, y, d].map(Math.round)); } return f; }); assert.deepEqual(maus, [], id); await p.evaluate(() => J().menu());
  } assert.deepEqual(erros, []);
});

test("cabe tudo: o menu, os comandos, a pausa e o resultado veem-se inteiros em todos os ecrãs", async () => {
  const q = m => ({ medalha: m, melhor: { pts: 12345 } }), { p, c, erros } = await abre({ guardado: { "duelPass:off": true, onda: { ondas: { enseada: q("Bronze"), laje: q("Prata"), canhao: q("Azulejo") } } } }), cdp = await c.newCDPSession(p), faltas = [];
  const percorre = async (fase, ve, l = ECRAS) => { for (const e of l) { const [width, height, top, right, bottom, left] = e; await noEcra(p, cdp, e); for (const x of await p.evaluate(ve, { x: left, y: top, X: width - right, Y: height - bottom })) faltas.push(`${fase} ${width}x${height}: ${x}`); } };
  const painel = e => {
    const f = [], q = s => [...document.querySelectorAll(s)].filter(n => n.offsetWidth), r = n => n.getBoundingClientRect(), nome = n => n.textContent || n.getAttribute("aria-label"), toca = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, rola = q(".og-painel, .og-lado").some(n => n.scrollHeight > n.clientHeight + 1);
    for (const n of q(".og-capa h3, .og-sub, .og-dados, .og-fim div, .og-ondas button, .og-tabela li, .og-acoes .btn")) { const b = r(n); if (b.left < e.x - 1 || b.right > e.X + 1) f.push(nome(n) + " sai para o lado"); if (n.scrollWidth > n.clientWidth + 2) f.push(nome(n) + " com o texto cortado"); if (b.top < e.y - 1 || !rola && b.bottom > e.Y + 1) f.push(nome(n) + " sai em altura"); for (const t of q(".topbar .icon-btn")) if (toca(b, r(t)) && (n.matches("button, li") || n.matches("h3") && (() => { const g = document.createRange(); g.selectNodeContents(n); return toca(g.getBoundingClientRect(), r(t)); })())) f.push(nome(n) + " por baixo de um botão do canto"); }
    for (const n of q(".og-acoes .btn, .og-ondas button")) if (r(n).height < 43.5) f.push(nome(n) + " baixo demais para o dedo"); const p = q(".og-acoes .primary")[0]; if (r(p).bottom > e.Y + 1) f.push("o botão principal não se vê"); return f;
  };
  const comandos = e => {
    const f = [], r = n => n.getBoundingClientRect(), toca = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; document.querySelector(".og-pts b").textContent = "23 456"; document.querySelector(".og-pts em").textContent = "×2,75"; document.querySelector(".og-vel span").textContent = "Espuma a 120 m"; document.querySelector(".og-dica").textContent = "O joystick aponta a prancha. O botão faz a manobra que lá estiver escrita."; document.querySelector(".og-mao span").textContent = "Manobra";
    for (const mao of ["esquerda", "direita"]) { J().usa({ mao }); const l = [...document.querySelectorAll(".og-pts, .og-linha, .og-pausa, .og-vel, .og-leme, .og-mao, .og-dica")].filter(n => n.offsetWidth); for (const n of l) { const b = r(n); if (b.left < e.x - 1 || b.right > e.X + 1 || b.top < e.y - 1 || b.bottom > e.Y + 1) f.push([n.className, mao, "sai do ecrã"].join(" ")); for (const q of l) if (q !== n && toca(b, r(q))) f.push([n.className, "por cima de", q.className, mao].join(" ")); }
      /* carrega-se no que se vê */ const vai = (n, t, x, y) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: "touch", clientX: x, clientY: y, bubbles: true })), z = n => { const b = r(n); return [(b.left + b.right) / 2, (b.top + b.bottom) / 2]; }; const [mx, my] = z(document.querySelector(".og-mao")); const C = J().C; Object.assign(C, { dentro: false, voa: 0, mt: 0, man: "", f: .85, min: .1, uq: 1, bt: false, t: 5, s: 5, dir: 0 }); vai(0, "pointerdown", mx, my); if (!J().pede().mao) f.push("o botão não faz a manobra " + mao); vai(0, "pointerup", mx, my); if (document.querySelector(".og-mao span").scrollWidth > 100) f.push("nome da manobra largo demais");
      const [x, y] = z(document.querySelector(".og-leme")); C.k &= ~1; for (const d of [1, -1]) { vai(0, "pointerdown", x, y); vai(0, "pointermove", x, y - 60 * d); const m = J().pede(); if (m.dir !== d) f.push("joystick " + mao + " " + d + " deu " + m.dir); vai(0, "pointerup", x, y); } }
    return f;
  };
  await percorre("menu", painel); await p.getByRole("button", { name: "Surfar" }).click(); await avanca(p, 700, .8); await p.evaluate(() => { J().avanca(0, 0); J().para(); }); await percorre("onda", comandos, TELEMOVEIS); await p.evaluate(() => J().usa({ mao: "esquerda" }));
  await p.keyboard.press("Escape"); await p.locator('.og[data-modo="pausa"]').waitFor(); await percorre("pausa", painel); await p.evaluate(() => { J().parte(); J().avanca(6600, .8); J().mostraFim(); }); await percorre("resultado", painel);
  await p.evaluate(() => { location.hash = "#/d/" + Sala.duelCode.encode("onda", { d: "canhao", b: "0001", s: 9000, t: 70, p: 0, w: 1 }, "WWWWWWWWWWWWWWWW"); }); await p.locator('.og[data-modo="menu"] .og-tabela .amigo').waitFor({ timeout: 90000 }); await percorre("duelo", painel);
  assert.deepEqual([...new Set(faltas)], []); assert.deepEqual(erros, []);
});
