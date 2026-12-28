/* Dívida, sem browser: a freguesia está inteira e não está ao espelho, virar para a direita vira para a direita, as entregas fazem-se a tempo,
   a perseguição é justa, o trânsito e a gente andam onde devem, a história está completa e os ficheiros grandes estão como o jogo os espera.
   O que se vê e se carrega está em divida-ecra.teste.mjs.   node --test testes/divida.teste.mjs */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { B, M, onde, guia, parede } from "./ajuda-divida.mjs";
import { EU, MISSOES, SITIOS, RETRATOS, QUEM, FINAIS, CONVERSA, BUZINADAS } from "../js/divida/historia.js";
import { FICHEIROS, CAIXA, tamanho } from "../js/divida/pacote.js";
import { veredicto } from "../js/divida/aviso.js";
const hip = Math.hypot, NOMES = Object.keys(SITIOS);

test("a freguesia está inteira, com as ruas onde estão, e não está ao espelho", () => {
  assert.equal(M.contam.length, 27); assert.equal(new Set(M.contam).size, 27); assert.ok(M.casas.length > 3500, "casas: " + M.casas.length);
  const meio = n => { let x = 0, z = 0, L = 0; for (const r of M.ruas) if (r.nome === n) { const o = B.em(r, r.L / 2, {}); x += o.x * r.L; z += o.z * r.L; L += r.L; } assert.ok(L, n); return [x / L, z / L]; };
  /* x cresce para nascente e z para sul. No mapa verdadeiro, a Rua do Pombal fica a norte e a poente da Avenida da Portela, e a Rua Sol Nascente a nascente das duas. */
  const p = meio("Rua do Pombal"), a = meio("Avenida da Portela"), s = meio("Rua Sol Nascente"); assert.ok(p[1] < a[1] && p[0] < a[0], "Pombal " + p + ", Portela " + a); assert.ok(s[0] > a[0] && s[0] > p[0], "Sol Nascente " + s);
  /* a Avenida Albino Marques desce da rotunda da igreja para nascente e para sul, até à escola */
  const sitio = t => { const c = M.casas.find(c => c.s === t); let x = 0, z = 0; for (let i = 0; i < c.P.length; i += 2) { x += c.P[i]; z += c.P[i + 1]; } return [x / (c.P.length / 2), z / (c.P.length / 2)]; }, ig = sitio("igreja"), es = sitio("escola"), av = meio("Avenida Albino Marques");
  assert.ok(ig[0] < av[0] && av[0] < es[0] + 60 && ig[1] < av[1], `igreja ${ig}, avenida ${av}, escola ${es}`); assert.ok(B.rua(...es, 60, 4).r.nome === "Avenida Albino Marques"); assert.ok(hip(ig[0] - meio("Avenida do Loureiro")[0], 0) < 900); assert.ok(B.altura(...ig) > B.altura(...es), "a igreja fica mais alta do que a escola");
});

test("virar para a direita vira o carro para a direita, a qualquer rumo", () => {
  for (const h of [0, 1, 2.5, -2]) for (const lado of [1, -1]) {
    const [x0, z0] = onde("beto"), c = B.carro(x0, z0, h); c.vx = Math.cos(h) * 6; c.vz = Math.sin(h) * 6; c.v = c.vl = 6; for (let k = 0; k < 16; k++) B.passo(c, { vol: lado, ac: .3, tr: 0, mao: false });
    assert.ok(B.giro(c.h - h) * lado > .05, `rumo ${h}, lado ${lado}: rodou ${B.giro(c.h - h)}`); assert.ok((-(c.x - x0) * Math.sin(h) + (c.z - z0) * Math.cos(h)) * lado > .02, "foi para o outro lado"); /* a direita de quem olha para h, com o sul em z positivo */
  }
});

test("o carro é um utilitário de 1996: arranca devagar, trava a tempo e não anda de lado no alcatrão", () => {
  const { altura, classe, gp, ga, gr, gc } = M, nada = { perto() {} }; Object.assign(M, { altura: () => 100, classe: () => M.pisos.indexOf("alcatrao"), gp: nada, ga: nada, gr: nada, gc: nada });
  try { const c = B.carro(0, 0, 0); let t = 0; while (c.v < 27.78 && t < 60) { B.passo(c, { vol: 0, ac: 1, tr: 0, mao: false }); t += B.DT; } assert.ok(t > 9 && t < 15, "0 a 100 em " + t); const x = c.x; while (c.v > .2) B.passo(c, { vol: 0, ac: 0, tr: 1, mao: false }); assert.ok(c.x - x > 32 && c.x - x < 55, "para em " + (c.x - x)); } finally { Object.assign(M, { altura, classe, gp, ga, gr, gc }); }
});

test("todas as entregas se fazem, com calma e com pressa, a tempo e sem partir a caixa", () => {
  let n = 0; for (const m of MISSOES) { let de = onde(m.onde); for (const p of m.passos.filter(p => p.t === "vai")) { const a = onde(p.em); n++; for (const arte of [.8, 1.2]) { const r = guia(de, a, arte); assert.ok(hip(r.c.x - a[0], r.c.z - a[1]) < 9, p.sitio); if (p.tempo) assert.ok(r.t < p.tempo * (arte > 1 ? .7 : .85), `${p.sitio}: ${r.t} s de ${p.tempo}`); if (p.fragil) assert.ok(r.c.dano < p.fragil * .5, p.sitio + ": dano " + r.c.dano); } de = a; } } assert.ok(n >= 7);
});

test("a missão anda passo a passo, e falha pela caixa, pela hora e por ser apanhado", () => {
  const vai = o => ({ passos: [{ t: "vai", x: 0, z: 0, ...o }] }), c = B.carro(300, 0, 0); let m = B.missao(vai({ tempo: 2 })); B.segue(m, c); for (let k = 0; k < 130; k++) B.andaMissao(m, c, B.DT); assert.equal(m.perdeu, "Chegaste tarde demais.");
  m = B.missao(vai({ fragil: 30 })); B.segue(m, c); c.dano += 15; B.andaMissao(m, c, B.DT); assert.equal(B.carga(m, c), .5); c.dano += 20; B.andaMissao(m, c, B.DT); assert.equal(m.estado, "falhou");
  m = B.missao({ passos: [{ t: "foge", segundos: 2 }] }); B.segue(m, c); for (let k = 0; k < 400 && m.estado === "corre"; k++) B.andaMissao(m, c, B.DT, { x: c.x + 5, z: c.z, ve: true }); assert.equal(m.perdeu, "Apanharam-te."); m = B.missao({ passos: [{ t: "foge", segundos: 2 }] }); B.segue(m, c); for (let k = 0; k < 130; k++) B.andaMissao(m, c, B.DT, { x: c.x + 200, z: c.z, ve: false }); assert.equal(m.estado, "feita");
});

/* A fuga da terceira missão: começa no pinhal e foge-se para a frente. O carro preto chega-se mesmo ao pé, não bate nas árvores, e quem não para acaba por o despistar. */
const dentroTudo = r => { if (r.cabe === undefined) { const p = {}; r.cabe = true; for (let s = 0; s <= r.L && r.cabe; s += 5) { B.em(r, s, p); r.cabe = B.dentro(M.jogo, p.x, p.z); } } return r.cabe; };
function fuga(arte, semente) {
  const R = B.acaso(semente * 77 + 5), c = guia(onde("nelinho"), onde("mata"), 1).c; Object.assign(c, { vx: 0, vz: 0, v: 0, vl: 0, vt: 0, r: 0 }); const q = B.rua(c.x, c.z, 30, 4), p = B.em(q.r, q.s, {}), d = Math.cos(c.h) * p.tx + Math.sin(c.h) * p.tz > 0 ? 1 : -1, P = [[c.x, c.z]], o = B.em(q.r, q.s - d * 38, {}), m = B.perseguidor(o.x, o.z, c.h), ms = B.missao({ passos: [{ t: "foge", segundos: 5 }] }); B.segue(ms, c);
  const mete = (r, d, s0) => { if (d > 0) { for (let k = 0; k < r.n; k++) if (r.S[k] > s0) P.push([r.P[k * 2], r.P[k * 2 + 1]]); } else for (let k = r.n - 1; k >= 0; k--) if (r.S[k] < s0) P.push([r.P[k * 2], r.P[k * 2 + 1]]); }; let r = q.r, no = d > 0 ? r.b : r.a; mete(r, d, q.s);
  for (let k = 0; k < 60; k++) { const l = M.nos[no].s.filter(e => e.r !== r && e.r.c <= 4 && !(e.r.so && e.d < 0) && M.nos[e.vai].s.filter(u => u.r.c <= 4).length > 1 && dentroTudo(e.r)); if (!l.length) break; const e = l[Math.floor(R() * l.length)]; r = e.r; mete(r, e.d, e.d > 0 ? 0 : r.L); no = e.vai; }
  const est = {}; let t = 0, perto = 1e9, bateu = 0; for (; ms.estado === "corre" && t < 240; t += B.DT) { B.passo(c, arte ? B.piloto(c, P, est, arte) : { vol: 0, ac: 0, tr: 1, mao: false }); B.passo(m, m.pensa(c, B.DT)); bateu = Math.max(bateu, m.bate); B.encontro(c, m); B.andaMissao(ms, c, B.DT, m); perto = Math.min(perto, hip(m.x - c.x, m.z - c.z)); } return { estado: ms.estado, t, perto, bateu, porque: ms.perdeu };
}
test("a perseguição é justa: aperta com todos, larga quem não para, e apanha quem fica parado", () => {
  for (const arte of [.8, 1, 1.4]) for (const s of [1, 2, 3, 4]) { const r = fuga(arte, s), diz = JSON.stringify({ arte, s, ...r }); assert.equal(r.estado, "feita", diz); assert.ok(r.t > 35 && r.t < 130, "tempo: " + diz); assert.ok(r.perto < 28, "não chega a assustar: " + diz); }
  const r = fuga(0, 1); assert.equal(r.porque, "Apanharam-te."); assert.ok(r.t < 30, "parado, demora " + r.t);
});

test("o trânsito anda pela direita, sem ir às paredes nem entupir, e pisca para o lado para onde vira", () => {
  let certos = 0, errados = 0; for (const n of ["nelinho", "casa", "beto"]) {
    const j = B.carro(...onde(n), 0), T = B.transito(14, 3), antes = new Map(); T.enche(j); assert.ok(T.L.length >= 10); let N = 0, parados = 0, v = 0, esq = 0, muro = 0;
    for (let k = 0; k < 7200; k++) { T.anda(B.DT, j, [j]); if (k % 6 === 0) for (const c of T.L) { const a = antes.get(c); if (c.pisca) { if (!a) antes.set(c, { p: c.pisca, h: c.h, t: k }); } else if (a) { antes.delete(c); const g = B.giro(c.h - a.h); if (Math.abs(g) > .5 && k - a.t < 1200) if (g * a.p > 0) certos++; else errados++; } }
      if (k % 30 === 0) for (const c of T.L) { N++; v += c.v; if (c.parado > 0) parados++; const e = B.encosta(c.via, c.x, c.z); if (!c.via.so && c.via.l > 4.5 && e.d * c.dir < -.3 && e.s > 6 && e.s < c.via.L - 6) esq++; if (parede(c.x, c.z, 1.2) < c.R - .1) muro++; assert.ok([c.x, c.z, c.v, c.h].every(Number.isFinite)); } }
    assert.ok(v / N > 5, n + ": vão a " + v / N); assert.ok(parados / N < .12, n + ": parados " + parados / N); assert.ok(esq / N < .01, n + ": à esquerda " + esq / N); assert.ok(muro / N < .01, n + ": nas paredes " + muro / N);
  } assert.ok(certos > 8 && errados <= certos * .05, `piscas certos ${certos}, ao contrário ${errados}`);
});

test("a gente anda no passeio, e foge de quem lhe vai para cima", () => {
  const j = B.carro(...onde("nelinho"), 0), T = B.gente(18, 3); T.enche(j); assert.ok(T.L.length > 12); let N = 0, muro = 0, fora = 0; for (let k = 0; k < 5400; k++) { T.anda(B.DT, j, [j]); if (k % 30 === 0) for (const g of T.L) { N++; if (parede(g.x, g.z, .5) < .12) muro++; if (!M.passeio[M.classe(g.x, g.z)]) fora++; } } assert.ok(muro / N < .01 && fora / N < .03, `muro ${muro / N}, fora ${fora / N}`);
  /* um carro direito a uma pessoa, a cinquenta à hora: nunca lhe passa por cima */
  for (let s = 1; s <= 6; s++) { const G = B.gente(12, s); G.enche(j); const g = G.L[0], a = s, c = B.carro(g.x - Math.cos(a) * 22, g.z - Math.sin(a) * 22, a); c.vx = Math.cos(a) * 14; c.vz = Math.sin(a) * 14; c.v = 14; for (let k = 0; k < 150; k++) { c.x += c.vx * B.DT; c.z += c.vz * B.DT; G.anda(B.DT, c, [c]); assert.ok(hip(g.x - c.x, g.z - c.z) > c.R, "por cima de alguém"); } }
});

test("com comandos ao acaso nada rebenta e não se sai do mapa", () => {
  const R = B.acaso(9), c = B.carro(...onde("casa"), 0); let m = {}; for (let k = 0; k < 30000; k++) { if (k % 25 === 0) m = { vol: R() * 2 - 1, ac: R() < .7 ? 1 : 0, tr: R() < .3 ? 1 : 0, mao: R() < .15 }; B.passo(c, m); } assert.ok([c.x, c.z, c.y, c.v, c.h, c.dano].every(Number.isFinite)); assert.ok(B.dentro(M.jogo, c.x, c.z));
});

test("a história está completa, é do Toni, e está em português de Portugal", () => {
  assert.equal(EU.nome, "Toni"); assert.equal(EU.ano, 1996); assert.equal(FINAIS.length, MISSOES.length); assert.ok(CONVERSA.length >= 8 && BUZINADAS.length >= 4); for (const q in QUEM) assert.ok(q === "narra" || RETRATOS.includes(q), "sem retrato: " + q);
  for (const m of MISSOES) { assert.ok(SITIOS[m.onde]); for (const p of m.passos) { for (const [q, t] of p.f || []) { assert.ok(QUEM[q], q); assert.ok(t.length < 170, t); } for (const [, q] of p.radio || []) assert.ok(QUEM[q]); if (p.em) assert.ok(SITIOS[p.em]); if (p.pessoa) assert.ok(QUEM[[].concat(p.pessoa)[0]]); } }
  const f = ["js/divida", "js/games", "js/logic"].flatMap(d => fs.readdirSync(d).filter(n => d === "js/divida" || n === "divida.js").map(n => d + "/" + n)), t = f.map(n => fs.readFileSync(n, "utf8")).join(" ");
  assert.doesNotMatch(t, /\b(você|celular|ônibus|tela cheia|usuário|registro|equipe|pára|arquivo|baixar|dirigir)\b/i); assert.doesNotMatch(t, /\bRaf(a|ael)\b|volkswagen|\bpolo\b|\bVW\b/i, "o nome antigo ou uma marca verdadeira");
});

test("os ficheiros grandes estão cá todos, com o tamanho que o jogo diz, e cabem no alojamento", () => {
  for (const n in FICHEIROS) { const [f, t] = FICHEIROS[n], b = fs.statSync("delaes/" + f).size; assert.equal(b, t, f + ": corrige-se o tamanho em js/divida/pacote.js"); assert.ok(b < 25 * 1024 * 1024, f); }
  const usados = new Set(Object.values(FICHEIROS).map(f => f[0]).concat("capa-1.jpg")); assert.deepEqual(fs.readdirSync("delaes").filter(f => !usados.has(f)), [], "ficheiros que ninguém usa"); const mb = tamanho(Object.keys(FICHEIROS)) / 1e6; assert.ok(mb < 32, mb + " MB");
  assert.match(fs.readFileSync("scripts/publicar.sh", "utf8"), /cp -r [^\n]*\bdelaes\b/); const lic = fs.readFileSync("licencas/delaes.txt", "utf8"); for (const s of ["OpenStreetMap", "Overture", "Direção-Geral do Território", "Copernicus", "Poly Haven", "MakeHuman", "Freesound", "ODbL"]) assert.ok(lic.includes(s), s);
});

test("a cópia guardada do mundo não se perde quando a app muda de versão, nem passa pela outra", async () => {
  const ouve = {}, apagadas = [], eu = { addEventListener: (n, f) => { ouve[n] = f; }, registration: { scope: "https://x/" }, clients: { claim() {} }, skipWaiting() {} }, m = vm.createContext({ self: eu, caches: { keys: async () => ["sala-v1", "sala-v2x", CAIXA], delete: async k => { apagadas.push(k); }, open: async () => ({ match: async () => 0, keys: async () => [], put: async () => 0 }), match: async () => 0 }, URL, Request, Response, location: new URL("https://x/sw.js"), fetch: async () => { throw new Error("rede"); }, setTimeout, clearTimeout, Promise, console });
  vm.runInContext(fs.readFileSync("sw.js", "utf8"), m); let espera; ouve.activate({ waitUntil: p => { espera = p; } }); await espera; assert.ok(apagadas.includes("sala-v1"), "as antigas saem: " + apagadas); assert.ok(!apagadas.includes(CAIXA), "o mundo ficou sem cópia");
  let mexeu = false; ouve.fetch({ request: { url: "https://x/delaes/" + FICHEIROS.chao[0], method: "GET", mode: "cors", headers: new Headers() }, respondWith() { mexeu = true; }, waitUntil() {} }); assert.equal(mexeu, false, "os ficheiros grandes têm caixa própria");
});

test("o teste à placa gráfica dá o aviso certo", () => {
  assert.equal(veredicto(1900), "bom", "iPhone 15 Pro Max, que não diz a memória"); assert.equal(veredicto(1900, 8), "bom"); assert.equal(veredicto(1000, 8), "justo"); assert.equal(veredicto(1900, 6), "justo"); assert.equal(veredicto(1900, 4), "fraco"); assert.equal(veredicto(300, 8), "fraco"); assert.equal(veredicto(0), "fraco");
});
