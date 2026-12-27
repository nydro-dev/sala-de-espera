/* Dívida: o mapa de Delães não está trocado, virar para a direita vira para a direita em todo o lado, as três missões fazem-se, a perseguição
   é justa, e o jogo abre, conduz, faz pausa, falha, guarda e cabe no telemóvel de pé e deitado.   node --test testes/divida.teste.mjs */
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
import { semPintar, guardado, TELEMOVEIS, ECRAS } from "./ajuda-bolide.mjs";
import "../js/data/delaes.js";
import "../js/logic/divida.js";
import { MISSOES, SITIOS, RETRATO, QUEM } from "../js/divida/historia.js";
const B = globalThis.SalaLogica.divida, M = B.mapa(), hip = Math.hypot;
const guia = (de, a, arte, o) => { const q = B.caminho(...de, ...a), [p, n] = q.P, c = B.carro(p[0], p[1], Math.atan2(n[1] - p[1], n[0] - p[0]), o), e = {}; let k = 0; for (; k < 24000 && !(hip(c.x - a[0], c.z - a[1]) < 9 && c.v < 2); k++) B.passo(c, B.piloto(c, q.P, e, arte)); return { c, t: k * B.DT, L: q.L }; };

/* ---------- Sem ecrã ---------- */
test("a freguesia está inteira e não está ao espelho", () => {
  assert.equal(M.contam.length, 27); assert.equal(new Set(M.contam).size, 27); const meio = n => { let x = 0, z = 0, L = 0; for (const r of M.ruas) if (r.nome === n) { const o = B.em(r, r.L / 2, {}); x += o.x * r.L; z += o.z * r.L; L += r.L; } assert.ok(L, n); return [x / L, z / L]; };
  /* x cresce para nascente e z para sul. No mapa verdadeiro, a Rua do Pombal fica a norte e a poente da Avenida da Portela, e a Rua Sol Nascente a nascente das duas. */
  const p = meio("Rua do Pombal"), a = meio("Avenida da Portela"), s = meio("Rua Sol Nascente"); assert.ok(p[1] < a[1] && p[0] < a[0], "Pombal " + p + ", Portela " + a); assert.ok(s[0] > a[0] && s[0] > p[0], "Sol Nascente " + s);
});

test("virar para a direita vira para a direita: o carro, as rodas e o mapa redondo", () => {
  for (const h of [0, 1, 2.5, -2]) for (const lado of [1, -1]) {
    const c = B.carro(SITIOS.beto[0], SITIOS.beto[1], h), dir = o => -(o.x - x0) * Math.sin(h) + (o.z - z0) * Math.cos(h), x0 = c.x, z0 = c.z; /* a direita de quem olha para h, com o sul em z positivo */
    c.vx = Math.cos(h) * 8; c.vz = Math.sin(h) * 8; c.v = 8; for (let k = 0; k < 30; k++) B.passo(c, { vol: lado, ac: .5, tr: 0, mao: false }); assert.ok(dir(c) * lado > .2, `rumo ${h}, lado ${lado}: ${dir(c)}`); assert.ok(B.giro(c.h - h) * lado > .1);
  }
  /* as rodas, com as mesmas contas do desenho: a frente da roda vai para a direita (z do carro) e o cimo dela anda para a frente */
  const vs = fs.readFileSync("js/divida/carro.js", "utf8"), m = vs.match(/mat2 r = mat2\(([^)]*\)[^)]*\)[^)]*\)[^)]*\))\), s = mat2\(([^)]*\)[^)]*\)[^)]*\)[^)]*\))\)/); assert.ok(m); const conta = (t, a, b, [x, y]) => { const [p, q, r, s] = Function("a", "b", "cos", "sin", `return [${t}]`)(a, b, Math.cos, Math.sin); return [p * x + r * y, q * x + s * y]; };
  assert.ok(conta(m[2], 0, .4, [1, 0])[1] > .3, "roda da frente"); assert.ok(conta(m[1], .4, 0, [0, 1])[0] > .3, "a roda roda para a frente"); assert.match(fs.readFileSync("js/divida/cena.js", "utf8"), /k\.roda \+= /);
});

test("todas as entregas se fazem, com calma e com pressa, a tempo e sem partir a caixa", () => {
  const passos = MISSOES.flatMap((m, i) => { let de = SITIOS[m.onde]; return m.passos.filter(p => p.t === "vai").map(p => { const r = { de, p, a: SITIOS[p.em] }; de = r.a; return r; }); }); assert.ok(passos.length >= 7);
  for (const { de, p, a } of passos) for (const arte of [.8, 1.2]) { const r = guia(de, a, arte); assert.ok(hip(r.c.x - a[0], r.c.z - a[1]) < 9, p.sitio); if (p.tempo && arte > 1) assert.ok(r.t < p.tempo * .85, `${p.sitio}: ${r.t} s de ${p.tempo}`); if (p.fragil) assert.ok(r.c.dano < p.fragil * .5, p.sitio + ": dano " + r.c.dano); }
});

test("a missão anda passo a passo, e falha pela caixa, pela hora e por ser apanhado", () => {
  const vai = o => ({ passos: [{ t: "vai", x: 0, z: 0, ...o }] }), c = B.carro(300, 0, 0); let m = B.missao(vai({ tempo: 2 })); B.segue(m, c); for (let k = 0; k < 130; k++) B.andaMissao(m, c, B.DT); assert.equal(m.perdeu, "Chegaste tarde demais.");
  m = B.missao(vai({ fragil: 30 })); B.segue(m, c); c.dano += 15; B.andaMissao(m, c, B.DT); assert.equal(B.carga(m, c), .5); c.dano += 20; B.andaMissao(m, c, B.DT); assert.equal(m.estado, "falhou");
  m = B.missao({ passos: [{ t: "foge", segundos: 2 }] }); B.segue(m, c); for (let k = 0; k < 200 && m.estado === "corre"; k++) B.andaMissao(m, c, B.DT, { x: c.x + 5, z: c.z, ve: true }); assert.equal(m.perdeu, "Apanharam-te."); m = B.missao({ passos: [{ t: "foge", segundos: 2 }] }); B.segue(m, c); for (let k = 0; k < 130; k++) B.andaMissao(m, c, B.DT, { x: c.x + 200, z: c.z, ve: false }); assert.equal(m.estado, "feita");
});

/* Quem conduz bem escapa depressa; quem conduz devagar também escapa, mas custa-lhe mais. Parado, é apanhado. */
test("a perseguição é justa", () => {
  const L = Object.values(SITIOS), foge = (arte, k) => { const q = B.rua(...SITIOS.mata, 60, 4), p = B.em(q.r, q.s, {}), h = Math.atan2(p.tz, p.tx) + (k % 2 ? Math.PI : 0), c = B.carro(p.x, p.z, h), e = B.rua(p.x - Math.cos(h) * 62, p.z - Math.sin(h) * 62, 40, 4), o = B.em(e.r, e.s, {}), m = B.perseguidor(o.x, o.z, h), ms = B.missao({ passos: [{ t: "foge", segundos: 5 }] }); B.segue(ms, c); let a = k, r = null, est = {}, t = 0;
    for (; ms.estado === "corre" && t < 240; t += B.DT) { if (arte && (!r || hip(c.x - L[a][0], c.z - L[a][1]) < 30)) { a = (a + 1) % 6; r = B.caminho(c.x, c.z, ...L[a]).P; est = {}; } B.passo(c, arte ? B.piloto(c, r, est, arte) : { vol: 0, ac: 0, tr: 0, mao: false }); B.passo(m, m.pensa(c, B.DT)); B.encontro(c, m, 1, 1.25); B.andaMissao(ms, c, B.DT, m); } return [ms.estado, t]; };
  for (const k of [0, 1, 2]) { const [e, t] = foge(1.4, k); assert.equal(e, "feita"); assert.ok(t > 12 && t < 90, "depressa demais ou de menos: " + t); } assert.equal(foge(0, 0)[0], "falhou");
});

test("o trânsito anda na sua mão, sem ficar entupido, e com comandos ao acaso nada rebenta", () => {
  const j = B.carro(...SITIOS.nelinho, 0), T = B.transito(12, 3); T.enche(j); assert.ok(T.L.length >= 8); let n = 0, parados = 0, v = 0; for (let k = 0; k < 7200; k++) { T.anda(B.DT, j, [j]); if (k % 30 === 0) for (const c of T.L) { n++; v += c.v; if (c.parado > 0) parados++; assert.ok([c.x, c.z, c.v, c.h].every(Number.isFinite)); } } assert.ok(v / n > 5, "vão a " + v / n); assert.ok(parados / n < .1);
  const R = B.acaso(9), c = B.carro(...SITIOS.casa, 0); let m = {}; for (let k = 0; k < 30000; k++) { if (k % 25 === 0) m = { vol: R() * 2 - 1, ac: R() < .7 ? 1 : 0, tr: R() < .3 ? 1 : 0, mao: R() < .15 }; B.passo(c, m); } assert.ok([c.x, c.z, c.y, c.v, c.h, c.dano].every(Number.isFinite)); assert.ok(B.dentro(M.jogo, c.x, c.z), "não se sai do mapa");
});

test("a história está completa e em português de Portugal", () => {
  for (const m of MISSOES) for (const p of m.passos) { for (const [q, t] of p.f || []) { assert.ok(QUEM[q] && q in RETRATO, q); assert.ok(t.length < 170, t); } for (const [, q] of p.radio || []) assert.ok(QUEM[q]); if (p.em) assert.ok(SITIOS[p.em]); }
  const t = ["js/divida/historia.js", "js/divida/jogo.js", "js/games/divida.js"].map(f => fs.readFileSync(f, "utf8")).join(" "); assert.doesNotMatch(t, /\b(você|celular|ônibus|time|tela cheia|usuário|registro|equipe|pára)\b/i);
});

/* ---------- No browser ---------- */
let A; const abertas = []; before(async () => { A = await arranca(); }); after(() => A.fim()); afterEach(async () => { for (const c of abertas.splice(0)) await c.close(); });
async function abre(o = {}) {
  const { p, c, erros, pedidos } = await pagina(A.b, A.url, { ...o, guardado: { "seenHelp:divida": true, ...o.guardado } }); abertas.push(c); await semPintar(p); if (o.deitado) await p.setViewportSize({ width: 812, height: 375 });
  assert.deepEqual(pedidos.filter(u => /js\/divida\/|data\/delaes|css\/divida|three/.test(u)), [], "nada do 3D antes de abrir o jogo"); await p.evaluate(() => { window.J = () => Sala.gameById("divida").jogo()._; location.hash = "#/divida"; }); await p.locator('.dda[data-modo="menu"]').waitFor({ timeout: 90000 }); return { p, c, erros, pedidos };
}
async function noEcra(p, cdp, [width, height, top, right, bottom, left]) { await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } }); await p.setViewportSize({ width, height }); await p.locator(`.dda[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor(); }
const passaFala = p => p.evaluate(() => { for (let k = 0; k < 60 && J().modo === "fala"; k++) J().segueFala(); return J().modo; });

test("de pé: a primeira entrega do princípio ao fim, guardada, e a saída não deixa nada para trás", async () => {
  const { p, erros, pedidos } = await abre(); assert.equal(await p.locator(".dda-lista li, .dda-lista > *").count(), 3); await p.getByRole("button", { name: "Começar" }).click(); assert.equal(await p.evaluate(() => J().modo), "fala"); assert.match(await p.locator(".dda-fala").textContent(), /Delães|Rafael|Rafa/);
  let modo; for (let k = 0; k < 40; k++) { modo = await passaFala(p); if (modo === "fim") break; modo = await p.evaluate(() => { J().avanca(1500, 1.1); return J().modo; }); if (modo === "fim") break; } assert.equal(modo, "fim"); assert.equal(await p.locator(".dda-capa h3").textContent(), "A primeira caixa"); assert.match(await p.locator(".dda-conta").textContent(), /78\s500/);
  const g = await guardado(p, "divida"); assert.equal(g.aberto, 1); assert.ok(Object.keys(g.ruas).length >= 3);
  await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="divida"]').waitFor(); assert.match(await p.locator('.mn-tile[data-g="divida"]').textContent(), /1 de 3 entregas/); assert.equal(await p.evaluate(() => /dda-/.test(document.documentElement.className) || !!document.querySelector(".dda")), false);
  await p.evaluate(() => { location.hash = "#/divida"; }); await p.getByRole("button", { name: "Duas portas e um aviso" }).first().waitFor({ timeout: 90000 }); assert.deepEqual(pedidos.filter(u => !u.startsWith(A.url) && !/^(data|blob):/.test(u)), [], "não se pede nada a mais ninguém"); assert.deepEqual(erros, []);
});

test("no ecrã, o que está à direita aparece à direita, com o teclado e com o polegar", async () => {
  const { p, c, erros } = await abre({ deitado: true, guardado: { divida: { aberto: "<b>", euros: -4, ruas: "x", opc: { volante: 3, musica: "<i>" }, vezes: null, escala: -9 } } }); await p.evaluate(() => J().passeia()); assert.equal(await p.evaluate(() => J().modo), "corre");
  const v = await p.evaluate(() => { const j = J(), q = j.C, cam = j.s.cam; j.desenha(0); const P = (f, d) => { const o = cam.position.clone().set(q.x + Math.cos(q.h) * f - Math.sin(q.h) * d, q.y + 1, q.z + Math.sin(q.h) * f + Math.cos(q.h) * d).project(cam); return o.x; }; return [P(15, 5), P(15, -5)]; }); assert.ok(v[0] > .1 && v[1] < -.1, "o ecrã está ao espelho: " + v);
  /* o mapa redondo roda com o carro: o que está à direita fica à direita, e a frente para cima */
  const g = await p.evaluate(() => { const j = J(), x = document.querySelector(".dda-mapa canvas").getContext("2d"), l = []; let n = 0; const t = x.translate; x.translate = function (a, b) { t.call(x, a, b); if (n++) l.push(x.getTransform()); }; j.hud(1); delete x.translate; const q = j.C, m = l[0], P = (f, d) => { const X = q.x + Math.cos(q.h) * f - Math.sin(q.h) * d, Z = q.z + Math.sin(q.h) * f + Math.cos(q.h) * d; return [m.a * X + m.c * Z + m.e, m.b * X + m.d * Z + m.f]; }; return [P(0, 0), P(20, 0), P(0, 20)]; }); assert.ok(g[1][1] < g[0][1] - 5, "a frente é para cima"); assert.ok(g[2][0] > g[0][0] + 5, "a direita é para a direita");
  const vol = () => p.evaluate(() => { let v = 0; for (let k = 0; k < 20; k++) v = J().comandos().vol; return v; }); await p.keyboard.down("ArrowRight"); assert.ok(await vol() > .5); await p.keyboard.up("ArrowRight"); await p.keyboard.down("KeyA"); assert.ok(await vol() < -.5); await p.keyboard.up("KeyA"); await vol();
  const cdp = await c.newCDPSession(p), dedos = (type, l) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: l.map(([id, x, y]) => ({ id, x, y })) }), r = await p.evaluate(() => Object.fromEntries(["leme", "acel", "trava", "mao"].map(k => { const b = document.querySelector(k === "leme" ? ".dda-leme" : k === "mao" ? ".dda-mao" : ".dda-pedal." + k).getBoundingClientRect(); return [k, [b.x + b.width / 2, b.y + b.height / 2]]; }))); assert.ok(r.leme[0] < r.trava[0] && r.trava[0] < r.acel[0], "acelerador à direita do travão");
  await dedos("touchStart", [[1, ...r.leme], [2, ...r.acel]]); await dedos("touchMove", [[1, r.leme[0] + 50, r.leme[1]], [2, ...r.acel]]); let m = await p.evaluate(() => J().comandos()); assert.ok(m.vol > .5 && m.ac === 1, JSON.stringify(m)); await dedos("touchMove", [[1, r.leme[0] - 60, r.leme[1]], [2, ...r.acel]]); m = await p.evaluate(() => J().comandos()); assert.ok(m.vol < -.4, "para a esquerda: " + m.vol); await dedos("touchEnd", []); m = await p.evaluate(() => J().comandos()); assert.equal(m.ac, 0);
  await p.locator('[data-a="pausa"]').click(); assert.equal(await p.evaluate(() => J().modo), "pausa"); assert.deepEqual(erros, []);
});

test("a segunda e a terceira: o Nelinho, a caixa partida, tentar outra vez, a fuga e o fim do ato", async () => {
  const { p, erros } = await abre({ parado: true, guardado: { divida: { aberto: 1, euros: 0, ruas: {} } } }); await p.evaluate(() => { J().comeca(1, 0); }); await passaFala(p); await p.evaluate(() => J().avanca(9000, 1.1)); assert.equal(await p.evaluate(() => J().modo), "fala"); assert.match(await p.locator(".dda-fala").textContent(), /Nelinho/); await passaFala(p);
  await p.evaluate(() => { J().C.dano += 200; J().avanca(2); }); assert.equal(await p.evaluate(() => J().modo), "fim"); assert.match(await p.locator(".dda-capa").textContent(), /caixa partiu-se/i); await p.getByRole("button", { name: "Tentar outra vez" }).click(); assert.equal(await p.evaluate(() => J().modo), "corre");
  /* daqui para a frente, o carro aparece onde é preciso: o caminho já foi medido lá em cima */
  const chega = () => p.evaluate(() => { const j = J(), a = j.ms.passo; if (a.t === "vai") { const o = j.C; o.x = a.x; o.z = a.z; o.vx = o.vz = o.v = 0; j.avanca(4, 0); } return j.modo; }); let modo; for (let k = 0; k < 12 && modo !== "fim"; k++) { modo = await chega(); if (modo !== "fim") modo = await passaFala(p); } assert.equal(modo, "fim"); assert.equal((await guardado(p, "divida")).aberto, 2);
  await p.evaluate(() => J().comeca(2)); await passaFala(p); await chega(); await passaFala(p); assert.equal(await p.evaluate(() => J().ms.passo.t), "foge"); assert.ok(await p.evaluate(() => !!J().mau)); assert.ok(await p.evaluate(() => Math.hypot(J().mau.x - J().C.x, J().mau.z - J().C.z) > 30), "aparece longe");
  await p.evaluate(() => { for (let k = 0; k < 5 && J().modo === "corre"; k++) { J().mau.x = J().C.x + 400; J().mau.z = J().C.z; J().avanca(90, .5); } }); assert.equal(await p.evaluate(() => J().modo), "fala"); modo = ""; for (let k = 0; k < 6 && modo !== "fim"; k++) { modo = await passaFala(p); if (modo !== "fim") modo = await chega(); } assert.equal(modo, "fim"); const g = await guardado(p, "divida"); assert.equal(g.aberto, 3); assert.match(await p.locator(".dda-sub").textContent(), /história continua/);
  await p.evaluate(() => { J().passeia(); J().propoe(); }); await p.getByRole("button", { name: /Aceitar/ }).click(); await chega(); const e = await guardado(p, "divida"); assert.ok(e.euros >= 80, "o biscate abate à dívida: " + e.euros); assert.deepEqual(erros, []);
});

test("cabe tudo em todos os telemóveis, com o entalhe", { timeout: 240000 }, async () => {
  const { p, c, erros } = await abre({ parado: true, guardado: { divida: { aberto: 1, euros: 0, ruas: {} } } }), cdp = await c.newCDPSession(p), mau = [];
  const ve = (e, nome) => p.evaluate(([t, r, b, l, nome]) => { const W = innerWidth, H = innerHeight, f = [], visto = n => { const s = getComputedStyle(n), q = n.getBoundingClientRect(); return q.width > 2 && q.height > 2 && s.visibility !== "hidden" && +s.opacity > .05; }, V = [...document.querySelectorAll(".dda button, .dda-pedal, .dda-mao, .dda-leme, .dda-mapa, .dda-obj, .dda-capa h3, .dda-sub, .dda-planta, .dda-rua b, .dda-radio, .dda-dica")].filter(n => visto(n) && !n.closest(".dda-carrega") && (n.checkVisibility ? n.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true)), R = V.map(n => [n.className || n.textContent.trim(), n.getBoundingClientRect(), n]);
    for (const [k, q] of R) if (q.left < l - 1 || q.right > W - r + 1 || q.top < t - 1 || q.bottom > H - b + 1) f.push(`${nome} ${W}x${H}: ${k} sai [${[q.left, q.top, q.right, q.bottom].map(Math.round)}]`); for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const [a, x, m] = R[i], [d, y, n] = R[j]; if (m.contains(n) || n.contains(m)) continue; const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 3 && h > 3) f.push(`${nome} ${W}x${H}: ${a} por cima de ${d} (${Math.round(w)}x${Math.round(h)})`); } return f; }, [e[2], e[3], e[4], e[5], nome]);
  const cenas = [["menu", () => J().menu()], ["fala", () => { J().comeca(1, 2); }], ["entrega", () => { for (let k = 0; k < 60 && J().modo === "fala"; k++) J().segueFala(); J().hud(.2); }], ["pausa", () => J().pausa()], ["biscate", () => { J().passeia(); J().propoe(); J().hud(.2); }], ["conversa com um biscate à espera", () => { const j = J(), b = j.berma.nelinho; j.passeia(); j.propoe(); j.C.x = b.x; j.C.z = b.z; for (let k = 0; k < 160 && !document.querySelector(".dda.radio"); k++) j.hud(.2); if (!document.querySelector(".dda.radio")) throw new Error("o Nelinho não falou"); }], ["falhou", () => { J().comeca(1, 3); J().C.dano += 300; J().avanca(2); }]];
  for (const e of [...TELEMOVEIS, ...ECRAS.slice(TELEMOVEIS.length)]) { await noEcra(p, cdp, e); for (const [n, f] of cenas) { await p.evaluate(f); await p.evaluate(() => new Promise(r => { requestAnimationFrame(() => r()); setTimeout(r, 300); })); mau.push(...await ve(e, n)); } } assert.deepEqual(mau, []); assert.deepEqual(erros, []);
});
