/* Bólide, as corridas contra o computador: quem conduz os outros carros, os toques e a classificação (sem ecrã), o som deles, e os ecrãs, da escolha ao resultado.
   O carro, os comandos e o contra-relógio estão em bolide.teste.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { bancada, guardado, cores, noEcra, ECRAS } from "./ajuda-bolide.mjs";
import "../js/data/circuito-barlavento.js";
import "../js/data/circuito-linha.js";
import "../js/logic/bolide.js";
import "../js/logic/corrida.js";
import { Pelotao, VOZ, VOZES } from "../js/bolide/motor.js";
const B = globalThis.SalaLogica.bolide, LC = globalThis.SalaLogica.corrida, NIVEIS = LC.NIVEIS.map(n => n.id), { abre } = bancada();

/* ---------- Sem ecrã ---------- */
/* Corre até f dizer que chega (ou até todos acabarem) e conta o que se passou. m: o comando de quem joga, se houver. */
function corre(o, m, f = R => R.fase === "fim") {
  const R = LC.nova(o), r = { R, toques: 0, meus: 0, pior: 0, passagens: 0, fora: 0, parados: 0, passos: 0 }, outros = R.carros.filter(k => !k.eu); LC.larga(R);
  while (!f(R, outros) && R.t < 700) {
    LC.passo(R, m && m(R, R.eu.c)); r.passos++; for (const q of R.avisos) if (q.tipo === "toque") { r.toques++; r.pior = Math.max(r.pior, q.forca); if (q.a.eu || q.b.eu) r.meus++; } else if (q.tipo === "passa" && R.t > 10) r.passagens++; R.avisos.length = 0;
    for (const k of outros) { if (k.c.piso === 3) r.fora++; if (R.t > 4 && k.c.v < 4) r.parados++; }
  } return r;
}
const emTodos = f => { for (const id of ["linha", "barlavento"]) f(B.usa(id), id); }, retrato = R => JSON.stringify([R.t, R.ordem.map(k => k.quem.id), R.carros.map(k => [k.c.x, k.c.z, k.c.h, k.c.v, k.prog])]);

test("as corridas só usam contas que dão os mesmos bits em todos os motores: a mesma semente dá sempre a mesma corrida", () => {
  const t = fs.readFileSync("js/logic/corrida.js", "utf8").replace(/\/\*[\s\S]*?\*\//g, ""); assert.doesNotMatch(t, /\*\*|Date|performance|random|Math\.(?!abs|ceil|floor|max|min|round|sqrt)\w+/);
  emTodos((P, id) => { const o = { nivel: "extremo", voltas: 2, carros: 10, lugar: 5, semente: 4321 }, eu = (R, c) => B.piloto(c, .85), f = R => R.t > 50, a = retrato(corre(o, eu, f).R); assert.equal(retrato(corre(o, eu, f).R), a, id); assert.notEqual(retrato(corre({ ...o, semente: 4322 }, eu, f).R), a, "outra semente é outra corrida, " + id); });
});

test("na grelha cada um tem o seu lugar, dentro da pista e antes da linha de partida, e ninguém anda até as luzes se apagarem", () => {
  emTodos((P, id) => { for (const carros of [2, 6, 10]) for (const lugar of [1, carros / 2, carros]) {
    const R = LC.nova({ nivel: "medio", voltas: 3, carros, lugar, semente: 7 }), onde = [id, carros, lugar].join(" "), antes = retrato(R); assert.equal(R.carros.length, carros, onde); assert.equal(R.eu.pos, lugar, onde); assert.equal(new Set(R.carros.map(k => k.quem.id)).size, carros, onde);
    R.carros.forEach((k, j) => { const c = k.c; assert.ok(Math.abs(c.d) < P.meia[c.i] - 1 && c.v === 0 && c.dist < P.grelha && c.dist > P.grelha - 90, onde + ": " + k.quem.id); assert.ok(Math.cos(c.h) * P.tx[c.i] + Math.sin(c.h) * P.tz[c.i] > .999, "virado para a frente, " + onde); for (const q of R.carros.slice(j + 1)) assert.ok(Math.hypot(c.x - q.c.x, c.z - q.c.z) > 7.5, "encavalitados, " + onde); });
    for (let k = 0; k < 60; k++) LC.passo(R, B.comando(0, 1, 0)); assert.equal(retrato(R), antes, onde);
  } });
  /* o que se escolheu pode vir estragado de uma importação */
  const R = LC.nova({ nivel: "<b>", voltas: "muitas", carros: 99, lugar: -4, semente: NaN }); assert.deepEqual([R.N.id, R.voltas, R.carros.length, R.eu.pos], ["medio", 3, 10, 1]);
});

test("toda a gente chega ao fim, há ultrapassagens, os toques são raros, e cada nível anda mais do que o anterior", () => {
  emTodos((P, id) => { let antes = 1e9, passagens = 0; for (const nivel of NIVEIS) {
    const r = corre({ nivel, voltas: 3, carros: 10, semente: 77, eu: false }), { R } = r, diz = `${id} ${nivel}: ${JSON.stringify({ ...r, R: 0, venceu: R.vencedor && R.vencedor.fim })}`; assert.equal(R.fase, "fim", diz); passagens += r.passagens;
    assert.ok(r.toques <= 8 && r.pior < 9 && r.parados === 0 && r.fora < r.passos * .02, diz); assert.ok(R.ordem.every((k, j) => k.pos === j + 1 && k.feitas === 3 && (!j || k.fim >= R.ordem[j - 1].fim)), diz); assert.ok(R.ordem.at(-1).fim - R.vencedor.fim < 60, "os últimos também correm: " + diz);
    assert.ok(R.vencedor.fim < antes - 3, diz + ", o nível anterior fez " + antes); antes = R.vencedor.fim;
  } assert.ok(passagens >= 6, id + ": " + passagens + " ultrapassagens"); });
});

/* Quem guia bem, mas não vê tudo: segue a linha, foge de quem lhe aparece à frente e trava se não puder. */
function alguem(R, c) {
  let v = 99, d; for (const o of R.carros) { const ds = o.eu ? 0 : LC.entre(R.P, c, o.c), l = o.c.d - c.d, m = R.P.meia[c.i] - 1.2; if (ds < 2 || ds > 45 || Math.abs(l) > 2.6) continue; if (o.c.v < c.v + 1 && ds < 25) d = Math.max(-m, Math.min(m, o.c.d + (o.c.d > 0 ? -2.8 : 2.8))); if (Math.abs(l) < 1.9) v = Math.min(v, Math.sqrt(o.c.v ** 2 + 24 * Math.max(0, ds - 6.5))); }
  return B.piloto(c, Math.min(.86, v / R.P.vi[c.i]), d);
}
test("o Fácil ganha-se, saindo do meio, e no Extremo não basta guiar bem", () => {
  emTodos((P, id) => { const lugar = nivel => corre({ nivel, voltas: 3, carros: 10, lugar: 5, semente: 3 }, alguem, R => R.eu.fim).R.eu.pos, l = [lugar("facil"), lugar("extremo")]; assert.ok(l[0] === 1 && l[1] > 5, id + ": " + l); });
});

test("quem está parado, anda devagar, trava de repente ou vai em contramão é contornado, e ninguém fica preso atrás", () => {
  const MODOS = {
    "parado na grelha": () => B.comando(0, 0, 0), "parado na trajetória": (R, c) => R.t < 20 ? B.piloto(c, .8) : B.comando(0, 0, 1), "aos soluços": (R, c) => { const m = B.piloto(c, .85); return R.t % 6 > 5.2 ? B.comando(m.vol, 0, 1) : m; }, devagar: (R, c) => { const m = B.piloto(c, .8); return c.v > 22 ? B.comando(m.vol, 0, c.v > 25 ? 1 : 0) : m; },
    "em contramão": (R, c) => { const { P } = R, a = (c.i - Math.round(12 / P.ds) + P.n) % P.n, q = Math.cos(c.h) * (P.lz[a] - c.z) - Math.sin(c.h) * (P.lx[a] - c.x); return B.comando(q > 0 ? 1 : -1, c.v < 18 ? 1 : 0, 0); }
  };
  emTodos((P, id) => { for (const k in MODOS) for (const nivel of ["facil", "dificil"]) { const r = corre({ nivel, voltas: 2, carros: 10, lugar: 5, semente: 7919 }, MODOS[k], (R, l) => l.every(q => q.fim)), diz = `${id}, ${nivel}, ${k}: ${JSON.stringify({ ...r, R: r.R.t })}`; assert.ok(r.R.t < 260, "acabam todos: " + diz); assert.ok(r.meus <= 14 && r.parados < 240, diz); } });
});

test("um toque por trás trava quem bate e empurra quem leva, de lado afasta os dois, e nenhum faz pião", () => {
  const P = B.usa("linha"), dois = (ds, dd, va, vb) => { const R = LC.nova({ nivel: "medio", voltas: 1, carros: 2, lugar: 2, semente: 9 }), [b, a] = R.carros; LC.larga(R); for (const [k, s, d, v] of [[a, 200, 0, va], [b, 200 + ds, dd, vb]]) { const c = B.novo(s, d, 0); c.vx = Math.cos(c.h) * v; c.vz = Math.sin(c.h) * v; c.v = v; k.c = c; k.reage = 9; } for (let k = 0; k < 6; k++) LC.passo(R, B.comando(0, 0, 0)); return { a: a.c, b: b.c, toques: R.avisos.filter(q => q.tipo === "toque").length }; };
  const t = dois(5.1, 0, 70, 50), so = dois(60, 0, 70, 50); assert.ok(t.toques >= 1 && so.toques === 0); assert.ok(t.a.v < so.a.v - 9 && t.b.v > so.b.v + 4, `quem bate vai a ${t.a.v.toFixed(1)}, quem leva a ${t.b.v.toFixed(1)}`);
  const l = dois(0, 1.8, 60, 60); assert.ok(Math.abs(l.b.d - l.a.d) > 1.8 && Math.abs(l.a.v - l.b.v) < 1); for (const c of [t.a, t.b, l.a, l.b]) assert.ok(Math.cos(c.h) * P.tx[c.i] + Math.sin(c.h) * P.tz[c.i] > .995 && Math.abs(c.r) < .5, "sem pião");
});

test("atrás de outro carro, na reta, o ar trava menos; sozinho ou ao lado, não", () => {
  emTodos((P, id) => {
    /* o princípio dos 330 metros mais direitos do circuito */
    let s0 = 0, menos = 9; for (let i = 0; i < P.n; i++) { let t = 0; for (let m = 0; m < 330; m += 8) { const a = (i + Math.round(m / P.ds)) % P.n, b = (i + Math.round((m + 8) / P.ds)) % P.n; t += Math.abs(P.tx[a] * P.tz[b] - P.tz[a] * P.tx[b]); } if (t < menos) { menos = t; s0 = i * P.ds; } }
    const v = (ds, dd) => { const R = LC.nova({ nivel: "extremo", voltas: 1, carros: 2, lugar: 2, semente: 9 }), [b, a] = R.carros; LC.larga(R); for (const [k, s, d] of [[a, s0, 0], [b, s0 + ds, dd]]) { const c = B.novo(s, d, 0); c.vx = Math.cos(c.h) * 70; c.vz = Math.sin(c.h) * 70; c.v = 70; k.c = c; k.reage = 9; }
      for (let k = 0; k < 200; k++) { b.c.vx = Math.cos(b.c.h) * 72; b.c.vz = Math.sin(b.c.h) * 72; b.c.v = 72; LC.passo(R, B.comando(0, 1, 0)); } return a.c.v; };
    const colado = v(45, 0), so = v(-300, 0), lado = v(45, 4); assert.ok(so > 70 && colado > so + 1 && Math.abs(lado - so) < .2, [id, colado, so, lado].join(" "));
  });
});

test("quem leva voltas de atraso acaba quando passa a meta, atrás de quem as deu todas", () => {
  B.usa("linha"); const { R } = corre({ nivel: "extremo", voltas: 3, carros: 4, lugar: 1, semente: 5 }, (R, c) => { const m = B.piloto(c, .6); return c.v > 34 ? B.comando(m.vol, 0, m.tr) : m; }); assert.equal(R.fase, "fim"); assert.deepEqual([R.eu.pos, R.eu.feitas < 3, R.eu.fim > R.vencedor.fim], [4, true, true]);
});

test("os motores dos outros ouvem-se do lado de onde vêm e mais baixos ao longe, não estalam ao trocar de carro e calam-se", () => {
  const sr = 48000, N = VOZ.length, fora = [-1, 0, 0, 0, 0, 0, 0], toca = (f, seg) => { const p = new Pelotao(sr), n = sr * seg & ~127, x = [new Float32Array(n), new Float32Array(n)]; for (let i = 0; i < n; i += 128) { if (i % 768 === 0) { const l = f(i / sr); p.recebe(Float32Array.from({ length: VOZES * N }, (_, j) => (l[j / N | 0] || fora)[j % N])); } const e = new Float32Array(128), d = new Float32Array(128); p.enche(e, d, 128); x[0].set(e, i); x[1].set(d, i); } return x; };
  const forca = (x, a, b) => { let s = 0; for (let i = a * sr | 0; i < b * sr; i++) s += x[i] * x[i]; return Math.sqrt(s / ((b - a) * sr)); }, ouve = (g, l, c) => toca(() => [[3, 10500, 1, 0, g, l, c]], 1).map(x => forca(x, .4, .95));
  const [ce, cd] = ouve(.5, 0, 9000), [ee, ed] = ouve(.5, -.85, 9000), [de, dd] = ouve(.5, .85, 9000), [le, ld] = ouve(.1, 0, 3000), diz = [ce, cd, ee, ed, de, dd, le, ld].map(v => v.toFixed(4)).join(" "); assert.ok(ce > .03 && Math.abs(ce - cd) < ce * .05 && ee > ed * 5 && dd > de * 5 && le < ce / 4 && ld < cd / 4, diz);
  const t = toca(s => [[s < .6 ? 1 : 2, s < .6 ? 11000 : 7000, 1, 0, .4, s < .6 ? -.8 : .8, 8000]], 1.3); let salto = 0; for (let i = sr * .3 | 0; i < sr * 1.25; i++) salto = Math.max(salto, Math.abs(t[0][i] - t[0][i - 1]), Math.abs(t[1][i] - t[1][i - 1])); assert.ok(salto < .2, "salto de " + salto.toFixed(3)); assert.ok(forca(t[0], .3, .55) > forca(t[1], .3, .55) * 3 && forca(t[1], .9, 1.25) > forca(t[0], .9, 1.25) * 3, "passou de um lado para o outro");
  const s = toca(q => q < .5 ? [0, 1, 2, 3].map(j => [j, 9000 + j * 700, 1, 0, 1, 0, 9000]) : [], 1.2); assert.ok(s[0].every(v => Math.abs(v) <= .98)); assert.ok(forca(s[0], .9, 1.2) < 1e-4, "calam-se"); const p = new Pelotao(sr), e = new Float32Array(128); p.recebe(new Float32Array(VOZES * N).fill(NaN)); p.recebe(new Float32Array(3)); p.enche(e, e, 128); assert.ok(e.every(Number.isFinite), "números estragados não fazem nada");
});

/* ---------- No browser ---------- */
const tipo = async (p, t) => { await p.locator(`.bo-modos [data-a="${t}"]`).click(); await p.locator(`.bo[data-modo="menu"][data-tipo="${t}"]`).waitFor({ timeout: 60000 }); }, marca = async (p, grupo, nome) => { await p.getByRole("radiogroup", { name: grupo }).getByRole("radio", { name: nome, exact: true }).click(); }, marcados = p => p.locator('.bo-corrida [aria-checked="true"]').evaluateAll(l => l.map(n => (n.querySelector("b") || n).textContent));
const parte = async p => { await p.locator(".bo-acoes .btn.primary").click(); await p.waitForFunction(() => J().modo === "corre", null, { timeout: 40000 }); }, avanca = (p, n, arte) => p.evaluate(([n, a]) => { J().avanca(n, a); const { X } = J().K; return { modo: J().modo, t: X && X.t, pos: X && X.eu.pos }; }, [n, arte]);
/* leva a corrida até ao fim, com o piloto automático, e depois a televisão, até chegarem todos */
const acaba = async (p, arte) => { for (let k = 0; k < 60; k++) if ((await avanca(p, 600, arte)).modo !== "corre") break; await p.locator(".bo.festa").waitFor(); await p.evaluate(() => { const { K } = J(); for (let k = 0; k < 900 && (!K.X.pronta || document.querySelector(".bo.festa")); k++) K.depois(.2); }); await p.waitForFunction(() => J().modo === "fim" && J().K.X.pronta && !document.querySelector(".bo.festa")); };
const MEU = { pedais: 2, vezes: 9, medalha: "Prata", melhor: { ms: 84321, parciais: [27000, 55000] }, opc: { luz: "dia" } }, RANK = { "bolide:barlavento": [{ name: "Tu", score: 600000 - 84321, time: 84, date: 1 }] };

test("de pé: escolher a corrida, as cinco luzes, correr, ganhar e subir de nível, sem mexer no contra-relógio nem no ranking", async () => {
  const { p, erros, pedidos } = await abre({ guardado: { bolide: MEU, rank: RANK } }); assert.deepEqual(pedidos.filter(u => /corrida|rivais/.test(u)), [], "as corridas só se carregam quando se escolhem"); await tipo(p, "corrida");
  assert.deepEqual(await marcados(p), ["Fácil", "3", "10", "A meio"]); assert.deepEqual(await p.locator(".bo-niveis small").allTextContents(), Array(4).fill("Por correr")); await marca(p, "Voltas", "1"); await marca(p, "Carros", "4"); await marca(p, "Partida", "À frente"); assert.deepEqual(await marcados(p), ["Fácil", "1", "4", "À frente"]);
  /* na grelha: as luzes acendem-se uma a uma, e o acelerador não faz andar o carro */
  await p.locator(".bo-acoes .btn.primary").click(); await p.waitForFunction(() => J().modo === "partida" && document.querySelectorAll(".bo-luzes .on").length === 2, null, { timeout: 40000 }); await p.keyboard.down("ArrowUp"); await p.waitForFunction(() => document.querySelectorAll(".bo-luzes .on").length === 5, null, { timeout: 40000 });
  assert.deepEqual(await p.evaluate(() => [J().modo, J().C.v, J().K.X.t, J().K.X.carros.length, J().K.X.eu.pos]), ["partida", 0, 0, 4, 1]); await p.waitForFunction(() => J().modo === "corre" && J().C.v > 3, null, { timeout: 40000 }); await p.keyboard.up("ArrowUp"); assert.equal(await p.locator(".bo-conta").textContent(), "Vai!");
  await avanca(p, 420, .97); assert.ok(await cores(p) > 20, "a imagem tem céu, pista e carros"); assert.equal(await p.locator(".bo-torre li:visible").count(), 3); assert.equal(await p.locator(".bo-torre li.eu span").textContent(), "Tu"); assert.equal(await p.locator(".bo-rel small").textContent(), "Uma volta");
  await acaba(p, .97); assert.equal(await p.locator(".bo-capa h3").textContent(), "Vitória"); assert.equal(await p.locator(".bo-classe li").count(), 4); assert.equal(await p.locator(".bo-classe li").first().getAttribute("class"), "eu"); assert.equal(await p.locator(".bo-classe .falta").count(), 0); assert.match(await p.locator(".bo-classe li em").nth(3).textContent(), /^\+\d+\.\d{3}$/);
  const M = await guardado(p, "bolide"); assert.deepEqual(M.corridas, { "barlavento:facil": { vezes: 1, vitorias: 1, pos: 1, de: 4 } }); assert.deepEqual([M.melhor.ms, M.medalha, M.tipo, M.corrida], [84321, "Prata", "corrida", { nivel: "facil", voltas: 1, carros: 4, partida: "frente" }], "o contra-relógio fica como estava");
  assert.deepEqual([await guardado(p, "rank"), await guardado(p, "stats"), await guardado(p, "bolide:volta")], [RANK, null, null], "as voltas das corridas não vão para o ranking nem para as estatísticas");
  /* depois de ganhar, o botão maior sobe de nível */
  await p.getByRole("button", { name: "Subir a Médio" }).click(); await p.waitForFunction(() => J().modo === "partida", null, { timeout: 40000 }); assert.equal(await p.evaluate(() => J().K.X.N.id), "medio"); await p.waitForFunction(() => J().modo === "corre", null, { timeout: 40000 }); await avanca(p, 660, .5);
  await p.keyboard.press("r"); assert.equal(await p.evaluate(() => J().modo), "pausa", "a meio de uma corrida, uma tecla sem querer não deita tudo fora"); await p.keyboard.press("r"); assert.deepEqual(await p.evaluate(() => [J().modo, J().K.X.t]), ["partida", 0], "à segunda recomeça"); await p.locator('[data-a="pausa"]').click(); await p.getByRole("button", { name: "Terminar" }).click();
  assert.deepEqual(await p.locator(".bo-niveis small").allTextContents(), ["Ganhaste", "Por correr", "Por correr", "Por correr"]); assert.deepEqual((await guardado(p, "bolide")).corridas, M.corridas, "uma corrida que não se acaba não conta");
  await tipo(p, "tempo"); assert.equal(await p.locator(".bo-linha.eu span").textContent(), "1:24.321"); assert.deepEqual(erros, []);
});

test("deitado: pausa na grelha e a meio, classificação, voltar à pista, partilhar, e reabre onde se estava", async () => {
  const { p, erros } = await abre({ deitado: true, guardado: { bolide: { ...MEU, tipo: "corrida", pista: "linha", corrida: { nivel: "dificil", voltas: 1, carros: 10, partida: "tras" }, corridas: { "linha:dificil": { vezes: 3, vitorias: 0, pos: 9, de: 10 }, "linha:facil": "x" } } } }); await p.locator('.bo[data-tipo="corrida"]').waitFor(); assert.deepEqual(await marcados(p), ["Difícil", "1", "10", "Em último"]); assert.deepEqual(await p.locator(".bo-niveis small").allTextContents(), ["Por correr", "Por correr", "9.º lugar", "Por correr"]);
  const espera = f => p.waitForFunction(f, null, { timeout: 40000 }); await p.getByRole("button", { name: "Arrancar" }).click(); await espera(() => J().K.luzes === 2); assert.equal(await p.evaluate(() => J().K.X.eu.pos), 10); const vista = () => p.evaluate(() => J().opc.camara); await p.keyboard.press("c"); assert.equal(await vista(), "halo", "na grelha também se muda de vista"); await p.keyboard.press("Escape"); assert.equal(await p.evaluate(() => J().modo), "pausa"); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => J().K.luzes), 2, "em pausa as luzes também param");
  await p.getByRole("button", { name: "Continuar" }).click(); assert.ok(await p.evaluate(() => J().modo === "partida" && J().K.luzes < 2), "da grelha recomeça-se do princípio"); await espera(() => J().modo === "corre"); await avanca(p, 900, .95);
  /* quem vem ao lado é anunciado desse lado do ecrã */
  assert.deepEqual(await p.evaluate(() => { const { K } = J(), { X } = K, L = SalaLogica.bolide, eu = X.eu.c, outros = X.carros.filter(k => !k.eu), onde = outros.map(k => k.c), r = []; for (const lado of [-1, 1]) {
    outros.forEach((k, j) => { k.c = L.novo(eu.s - (j ? 90 : 4), eu.d + 2.5 * lado, eu.v); }); K.hud(0); const { c } = outros[0]; r.push([Math.sign(Math.cos(eu.h) * (c.z - eu.z) - Math.sin(eu.h) * (c.x - eu.x)), ...["e", "d"].map(n => { const a = document.querySelector(".bo-perto." + n), b = a.getBoundingClientRect(); return +a.style.opacity > .5 ? Math.sign(b.left + b.width / 2 - innerWidth / 2) : 0; })]);
  } outros.forEach((k, j) => { k.c = onde[j]; }); K.hud(0); return r; }), [[-1, -1, 0], [1, 0, 1]], "o aviso de quem vem ao lado");
  /* com um comando de jogos: o Y muda de vista e o X, a meio de uma corrida, só faz pausa */
  const toca = async (j, f) => { await p.evaluate(j => { B[j].value = 1; }, j); await espera(f); await p.evaluate(j => new Promise(r => { B[j].value = 0; requestAnimationFrame(() => requestAnimationFrame(r)); }), j); }; await p.evaluate(() => { window.B = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); navigator.getGamepads = () => [{ connected: true, axes: [0, 0], buttons: B }]; dispatchEvent(new Event("gamepadconnected")); });
  await toca(3, () => J().opc.camara === "cabina"); await p.locator('[data-a="camara"]').click(); assert.equal(await vista(), "longe"); assert.deepEqual(erros, [], "mudar de vista a correr não rebenta nada"); await toca(2, () => J().modo === "pausa");
  assert.match(await p.locator(".bo-dados").textContent(), /^Vais em \d+\.º$/); const linhas = await p.locator(".bo-classe li").evaluateAll(l => l.map(n => [...n.children].map(x => x.textContent))); assert.deepEqual(linhas.map(l => l[0]), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]); assert.ok(linhas.slice(1).every(l => /^\+(\d+\.\d|\d v\.)$/.test(l[3])), JSON.stringify(linhas)); const t = await p.evaluate(() => J().K.X.t); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => J().K.X.t), t, "em pausa ninguém anda");
  /* fora da pista e parado: volta-se à linha, atravessa-se quem lá estiver, e os outros não esperam */
  await p.getByRole("button", { name: "Continuar" }).click(); await espera(() => J().modo === "corre"); await avanca(p, 0, 0); await p.evaluate(() => { const { C, P } = J(), i = C.i; C.x = P.x[i] - P.tz[i] * (P.meia[i] + 12); C.z = P.z[i] + P.tx[i] * (P.meia[i] + 12); C.vx = C.vz = C.v = 0; }); await p.keyboard.press("Backspace"); await espera(() => Math.abs(J().C.d) < J().P.meia[J().C.i] && J().K.X.eu.imune > 0);
  await acaba(p, .95); const r = (await guardado(p, "bolide")).corridas["linha:dificil"], pos = await p.evaluate(() => J().K.X.eu.pos); assert.deepEqual([r.vezes, r.pos], [4, Math.min(9, pos)]); assert.equal(await p.locator(".bo-capa h3").textContent(), pos === 1 ? "Vitória" : pos + ".º lugar"); assert.match(await p.locator(".bo-sub").textContent(), /^Difícil, 1 volta, 10 carros$/);
  await p.getByRole("button", { name: "Partilhar" }).click(); await p.locator("#modal-body").waitFor(); const texto = await p.locator("#modal-body").textContent(); assert.match(texto, /Difícil|difícil|Partilhar|Copiar/); await p.evaluate(() => Sala.modal.close(true));
  await p.getByRole("button", { name: "Outra vez" }).click(); await espera(() => J().modo === "partida"); await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="bolide"]').waitFor(); assert.equal(await p.evaluate(() => /bo-/.test(document.documentElement.className) || !!document.querySelector(".bo")), false);
  await p.evaluate(() => { location.hash = "#/bolide"; }); await p.locator('.bo[data-modo="menu"][data-tipo="corrida"]').waitFor({ timeout: 90000 }); assert.deepEqual(await marcados(p), ["Difícil", "1", "10", "Em último"]); assert.deepEqual(erros, []);
});

/* Rui, 23/12/2026: nada de imagem a tremer, nunca. Um toque ouve-se e desvia o carro, mas a câmara roda sempre devagar (o mesmo que se pede às voltas sem ninguém, em bolide.teste.mjs). */
test("um toque de lado, uma pancada por trás ou bater em quem vai à frente não abana a imagem, em nenhuma das câmaras", async () => {
  const { p, erros } = await abre({ guardado: { bolide: { ...MEU, tipo: "corrida", pista: "linha" } } }), pior = {}; await p.locator('.bo[data-tipo="corrida"]').waitFor();
  for (const [width, height] of [[393, 852], [852, 393]]) {
    await p.setViewportSize({ width, height }); await p.locator(`.bo[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor(); Object.assign(pior, await p.evaluate(() => {
      const { s, P } = J(), { bolide: B, corrida: LC } = SalaLogica, o = {}; s.r.render = () => {};
      for (const cam of ["longe", "halo", "cabina"]) for (const [nome, ds, dd, va, vb, lat] of [["de lado", 0, 2.05, 22, 22, -9], ["por trás", -5.35, 0, 45, 58, 0], ["à frente", 5.35, 0, 58, 45, 0]]) {
        const R = LC.nova({ nivel: "medio", voltas: 1, carros: 2, lugar: 2, semente: 9 }), [b, a] = R.carros, poe = (k, s, d, v, l) => { const c = B.novo(s, d, 0); c.vx = Math.cos(c.h) * v - Math.sin(c.h) * l; c.vz = Math.sin(c.h) * v + Math.cos(c.h) * l; c.v = v; k.c = c; k.reage = 9; }; LC.larga(R); poe(a, 3900, 0, va, 0); poe(b, 3400, 0, 0, 0); s.muda(cam); s.salta(); let antes = null, muda = null, m = 0, toques = 0, v = 0;
        for (let k = 0; k < 150; k++) { if (k === 60) { const i = a.c.i; poe(b, a.c.s + ds, a.c.d + dd, vb, lat); v = a.c.v; } LC.passo(R, B.piloto(a.c, .7, 0)); toques += R.avisos.filter(q => q.tipo === "toque").length; R.avisos.length = 0; s.desenha(a.c, 1 / 60, null, null, false, []); const e = s.cam.matrixWorld.elements, agora = [Math.atan2(-e[10], -e[8]), Math.asin(-e[9])], d = antes && [Math.atan2(Math.sin(agora[0] - antes[0]), Math.cos(agora[0] - antes[0])), agora[1] - antes[1]]; if (muda && k > 40) for (const q of [0, 1]) m = Math.max(m, Math.abs(d[q] - muda[q]) * 57.3 * innerHeight / s.cam.fov); antes = agora; muda = d; }
        o[[innerWidth, cam, nome].join(" ")] = [+m.toFixed(2), toques];
      } return o;
    }));
  }
  assert.equal(Object.keys(pior).length, 18); for (const k in pior) assert.ok(pior[k][1] > 0 && pior[k][0] < 1, k + ": " + JSON.stringify(pior)); assert.deepEqual(erros, []);
});

test("cabe tudo nas corridas: escolher, grelha, correr, pausa e resultado, em todos os ecrãs, sem nada cortado nem por cima de nada", async () => {
  const { p, c, erros } = await abre({ parado: true, guardado: { bolide: { ...MEU, vezes: 0, tipo: "corrida", pista: "linha", corrida: { nivel: "dificil", voltas: 10, carros: 10, partida: "tras" }, corridas: { "linha:facil": { vezes: 2, vitorias: 1, pos: 1, de: 10 }, "linha:extremo": { vezes: 1, vitorias: 0, pos: 10, de: 10 } }, pistas: { linha: { medalha: "Bronze", melhor: { ms: 86543, parciais: [27000, 55000] } } } } } }), cdp = await c.newCDPSession(p), faltas = []; await p.locator('.bo[data-tipo="corrida"]').waitFor(); await p.evaluate(() => { J().s.desenha = () => {}; });
  const percorre = async (fase, ve) => { for (const e of ECRAS) { const [w, h, cima, dir, baixo, esq] = e; await noEcra(p, cdp, e); await p.evaluate(() => new Promise(f => { let k = 0; const g = () => ++k > 3 ? f() : requestAnimationFrame(g); g(); })); for (const x of await p.evaluate(ve, { x: esq, y: cima, X: w - dir, Y: h - baixo, deitado: w > h, fase })) faltas.push(`${fase} ${w}x${h}: ${x}`); } };
  /* o que se escolhe, a classificação e os botões: dentro do ecrã, inteiros, sem se taparem uns aos outros nem aos botões do canto */
  const painel = e => {
    const f = [], q = s => [...document.querySelectorAll(s)].filter(n => n.offsetWidth), r = n => n.getBoundingClientRect(), nome = n => n.textContent || n.getAttribute("aria-label"), toca = (a, b, m = .6) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m, l = [...q(".bo-pistas button"), ...q(".bo-modos button"), ...q(".bo-niveis button"), ...q(".bo-escolha button"), ...q(".bo-escolha span"), ...q(".bo-classe li"), ...q(".bo-acoes .btn")];
    l.forEach((n, j) => { const b = r(n); if (b.left < e.x - 1 || b.right > e.X + 1 || b.top < e.y - 1 || b.bottom > e.Y + 1) f.push(nome(n) + " sai do ecrã"); if (n.scrollWidth > n.clientWidth + 2 || [...n.querySelectorAll("b, span, small, em")].some(t => t.scrollWidth > t.clientWidth + 1 && getComputedStyle(t).display !== "inline")) f.push(nome(n) + " cortado"); for (const t of q(".topbar .icon-btn")) if (toca(b, r(t), 0)) f.push(nome(n) + " por baixo de um botão do canto"); for (const o of l.slice(j + 1)) if (toca(b, r(o))) f.push(nome(n) + " por cima de " + nome(o)); });
    for (const n of q(".bo-niveis button")) if (r(n).height < 40) f.push(nome(n) + " baixo demais para o dedo"); return f;
  };
  /* a correr: os mostradores com os textos mais compridos, com e sem a dica, em todas as maneiras de virar */
  const mostra = e => {
    const f = new Set(), d = document, q = s => [...d.querySelectorAll(s)], R = d.querySelector(".bo"), dica = d.querySelector(".bo-dica"), fx = d.querySelector(".bo-faixa"), na = e.fase === "grelha"; for (const n of q(".bo-torre li")) { n.hidden = false; ["10", null, "da Encosta", "1 v."].forEach((t, j) => { if (t) n.children[j].textContent = t; }); } d.querySelector(".bo-rel b").textContent = "10.º"; d.querySelector(".bo-rel small").textContent = "Volta 10/10"; d.querySelector(".bo-vel b").textContent = "318"; for (const n of q(".bo-perto")) n.style.opacity = na ? "0" : "1"; R.classList.toggle("cone", !na); R.classList.toggle("drs", !na); d.querySelector(".bo-luzes").className = "bo-luzes" + (na ? "" : " fora");
    const S = { ".bo-rel": "lugar", ".bo-torre": "classificação", ".bo-mapa": "mapa", ".bo-bts": "botões", ".bo-vel": "velocidade", ".bo-cone": "cone de ar", ".bo-leme": "volante", ".bo-setas b": "seta", ".bo-pedal": "pedal", ".bo-luzes": "luzes", ".bo-faixa": "aviso", ".bo-dica": "dica", ".bo-perto": "seta de quem vem ao lado", ".bo-metade span": "metade do ecrã" };
    for (const ensina of [false, true]) { R.classList.toggle("ensina", ensina); for (const mao of ["esquerda", "direita"]) for (const [volante, ajuda, t] of [["polegar", "manual", "Desliza o polegar para virar. Do outro lado tens o travão e o acelerador."], ["botoes", "facil", "Usa as setas para virar. O carro acelera e trava sozinho."], ["inclinar", "manual", "Inclina o telemóvel para virar. Carrega na metade esquerda do ecrã para travar e na direita para acelerar."]]) {
      J().usa({ volante, ajuda, mao }); dica.textContent = ensina ? t : ""; fx.className = "bo-faixa on bom"; fx.children[0].textContent = na ? "Partes em 10.º" : "O Félix da Encosta passou-te"; fx.children[1].textContent = na ? "Arranca quando as luzes se apagarem" : "1:24.345, a mais rápida";
      const l = Object.entries(S).flatMap(([s, nome]) => q(s).filter(n => n.offsetWidth && +getComputedStyle(n).opacity > .05 && getComputedStyle(n).visibility !== "hidden").map(n => [nome, n, n.getBoundingClientRect()])), diz = (ensina ? "com a dica, " : "") + [mao, volante, ajuda].join("/") + ": ";
      l.forEach(([a, n, x], j) => { if (a !== "botões" && a !== "volante" && (x.left < e.x - .5 || x.right > e.X + .5 || x.top < e.y - .5 || x.bottom > e.Y + .5)) f.add(diz + a + " sai do ecrã"); for (const [b, m, y] of l.slice(j + 1)) if (a !== b && !n.contains(m) && !m.contains(n) && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) f.add(diz + a + " por cima de " + b); });
    } } return [...f].slice(0, 4);
  };
  await percorre("escolher", painel); await p.evaluate(() => { const { K } = J(), g = K.grelha; window.solta = () => { K.grelha = g; }; K.grelha = () => false; J().parte(); }); await percorre("grelha", mostra); await p.evaluate(() => { solta(); document.querySelector(".bo").dataset.modo = "corre"; }); await percorre("a correr", mostra);
  await p.evaluate(() => { document.querySelector('[data-a="pausa"]').click(); }); await percorre("pausa", painel); await p.evaluate(() => { J().menu(); Object.assign(J().K.G, { nivel: "facil", voltas: 1, partida: "frente", carros: 10 }); J().parte(); }); await p.waitForFunction(() => J().modo === "corre", null, { timeout: 40000 }); await acaba(p, .97);
  await p.evaluate(() => { const poe = (s, t) => { document.querySelector(s).textContent = t; }; if (document.querySelector(".bo-acoes .primary svg")) poe(".bo-acoes .primary span", "Subir a Extremo"); poe(".bo-capa h3", "10.º lugar"); poe(".bo-sub", "Extremo, 10 voltas, 10 carros"); poe(".bo-dados", "Melhor volta: 1:24.345. Nunca tinhas ficado tão à frente."); }); await percorre("resultado", painel); assert.deepEqual(faltas, []); assert.deepEqual(erros, []);
});

test("com o som ligado ouvem-se os quatro carros mais próximos, na grelha e a correr, e calam-se ao sair para o menu", async () => {
  const { p, erros } = await abre({ guardado: { settings: { sala3d: "nao", theme: "light", anim: "always", sound: true }, bolide: { ...MEU, tipo: "corrida", corrida: { nivel: "medio", voltas: 3, carros: 10, partida: "meio" } } } }); await p.locator('.bo[data-tipo="corrida"]').waitFor();
  await p.evaluate(() => { const f = AudioWorkletNode.prototype.constructor, m = MessagePort.prototype.postMessage; window.vozes = []; MessagePort.prototype.postMessage = function (d, ...r) { if (d && d.length === 28) vozes.push(Array.from(d)); else if (typeof d === "boolean") window.ligado = d; return m.call(this, d, ...r); }; }); await p.getByRole("button", { name: "Arrancar" }).click(); await p.waitForFunction(() => J().som && J().som.vivo && vozes.length > 3, null, { timeout: 40000 });
  const vivas = () => p.evaluate(() => { const v = vozes.at(-1); return [0, 7, 14, 21].map(j => v.slice(j, j + 7)).filter(q => q[0] >= 0); }), na = await vivas(); assert.equal(na.length, 4); assert.ok(na.every(q => q[1] > 2500 && q[1] < 9000 && q[4] > 0 && Math.abs(q[5]) <= .85), JSON.stringify(na)); await p.waitForFunction(() => J().modo === "corre", null, { timeout: 40000 }); await avanca(p, 300, .9); const n = await p.evaluate(() => vozes.length); await p.waitForFunction(n => vozes.length > n + 3, n);
  const l = await vivas(); assert.equal(l.length, 4); assert.equal(new Set(l.map(q => q[0])).size, 4, "um por voz"); assert.ok(l.every(q => q.every(Number.isFinite) && q[1] > 3000 && q[1] < 17000 && q[4] > .01 && q[4] <= 1), JSON.stringify(l)); await p.keyboard.press("Escape"); await p.getByRole("button", { name: "Terminar" }).click(); assert.equal((await vivas()).length, 0); assert.deepEqual(erros, []);
});

test("ao passar a meta: quem sai da app deixa de ouvir o motor e, com menos movimento, a imagem fica parada enquanto os outros chegam", async () => {
  const { p, erros } = await abre({ guardado: { settings: { sala3d: "nao", theme: "light", anim: "reduced", sound: true }, bolide: { ...MEU, tipo: "corrida", corrida: { nivel: "medio", voltas: 1, carros: 10, partida: "frente" } } } }); await p.locator('.bo[data-tipo="corrida"]').waitFor();
  await p.evaluate(() => { const m = MessagePort.prototype.postMessage, { s } = J(), f = s.desenha; MessagePort.prototype.postMessage = function (d, ...r) { if (typeof d === "boolean") window.ligado = d; return m.call(this, d, ...r); }; window.pintou = 0; s.desenha = (...a) => { pintou++; f(...a); }; });
  /* a imagem parada apaga-se quando muda o tamanho do ecrã: tem de se pintar outra vez */
  const roda = async (width, height) => { const n = await p.evaluate(() => pintou); await p.setViewportSize({ width, height }); await p.waitForFunction(n => pintou > n, n, { timeout: 40000 }); }; await p.waitForTimeout(400); await roda(390, 700); await parte(p); await p.waitForFunction(() => J().som && J().som.vivo && window.ligado, null, { timeout: 40000 });
  for (let k = 0; k < 60; k++) if ((await avanca(p, 600, .97)).modo !== "corre") break;
  assert.deepEqual(await p.evaluate(() => { const l = [!!document.querySelector(".bo.festa"), ligado], esconde = v => { Object.defineProperty(document, "hidden", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); l.push(ligado); }; esconde(true); esconde(false); return l; }), [true, true, false, false], "a passar a meta ouve-se o motor; com a app escondida cala-se"); await p.locator('.bo[data-modo="fim"]:not(.festa) .bo-classe').waitFor({ timeout: 40000 });
  const agora = () => p.evaluate(() => [pintou, J().K.X.t]), passa = async () => { const [n, t] = await agora(); await p.waitForFunction(t => J().K.X.t > t + 1, t, { timeout: 40000 }); return (await agora())[0] - n; }; await passa(); assert.equal(await passa(), 0, "a corrida continua, a imagem não mexe"); await roda(812, 375); await passa(); assert.equal(await passa(), 0, "e outra vez parada"); assert.deepEqual(erros, []);
});
