/* Rali: a física repete-se ao milésimo, os troços andam-se de ponta a ponta, o servidor só aceita passagens verdadeiras, o navegador
   sabe dizer tudo a tempo, e o jogo abre, corre, faz pausa e guarda a passagem com o telemóvel de pé e deitado. */
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { arranca, pagina } from "./ajuda.mjs";
import { semPintar, guardado, TELEMOVEIS, ECRAS } from "./ajuda-bolide.mjs";
import "../js/data/rali.js";
import "../js/logic/rali.js";
import { VOZ } from "../js/data/rali-voz.js";
import { CHAO } from "../js/data/rali-chao.js";
import { frases, avisa, todas, FALAS } from "../js/rali/navegador.js";
import { contorno, sinal } from "../js/rali/mapa.js";
import { Motor, CAMPOS } from "../js/rali/motor.js";
import { validar } from "../server/lib/validar.js";
const B = globalThis.SalaLogica.rali, TROCOS = ["xisto", "lua", "planalto", "montado", "costa", "vinhas"], emTodos = f => { for (const id of [...TROCOS].reverse()) { B.usa(id); f(B.ideal(), id); } };

let A; const abertas = []; before(async () => { A = await arranca(); }); after(() => A.fim()); afterEach(async () => { for (const c of abertas.splice(0)) await c.close(); });
async function abre(o = {}) {
  const { p, c, erros, pedidos } = await pagina(A.b, A.url, { ...o, guardado: { "seenHelp:rali": true, ...o.guardado } }); abertas.push(c); await semPintar(p); if (o.deitado) await p.setViewportSize({ width: 812, height: 375 });
  assert.deepEqual(pedidos.filter(u => /js\/rali\/|css\/rali|data\/rali|sons\/|three/.test(u)), [], "nada do 3D nem dos sons antes de abrir o jogo");
  await p.evaluate(() => { window.J = () => Sala.gameById("rali").jogo()._; location.hash = "#/rali"; }); await p.locator('.ra[data-modo="menu"]').waitFor({ timeout: 90000 }); return { p, c, erros, pedidos };
}
const avanca = (p, n, arte) => p.evaluate(([n, a]) => { J().avanca(n, a); return { modo: J().modo, s: J().C.s, ms: J().C.ms }; }, [n, arte]);
const escolhe = async (p, id) => { await p.locator(`[data-troco="${id}"]`).click(); await p.locator(`.ra[data-modo="menu"] [data-troco="${id}"][aria-checked="true"]`).waitFor({ timeout: 90000 }); };
async function noEcra(p, cdp, [width, height, top, right, bottom, left]) {
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } }); await p.setViewportSize({ width, height }); await p.locator(`.ra[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor();
  await p.evaluate(() => new Promise(f => { let k = 0; const g = () => ++k > 4 ? f() : requestAnimationFrame(g); g(); }));
}

test("os pilotos da casa fazem os tempos anunciados, sem bater, e a repetição dá o mesmo ao milésimo", () => {
  emTodos((P, id) => {
    let antes = 1e9; for (const p of P.pilotos) {
      const v = B.daCasa(p.arte), r = B.repetir(JSON.parse(JSON.stringify(v))), onde = p.nome + ", " + id; assert.equal(v.ms, p.ms, onde); assert.equal(r.ms, p.ms, onde); assert.ok(p.ms < antes); antes = p.ms;
      const c = B.partida(); let bate = 0, mato = 0; for (const q of B.le(v.log)) { B.passo(c, B.decifra(q)); bate = Math.max(bate, c.bate); if (c.piso === B.MATO) mato++; } assert.equal(bate, 0, onde + ": bateu"); assert.ok(mato < 30, onde + ": andou pelo mato, " + mato);
      assert.ok(r.parciais.length === 2 && r.parciais[0] < r.parciais[1] && r.parciais[1] < r.ms);
    }
    assert.equal(P.pilotos.length, 4); assert.ok(B.daCasa(1).ms < P.pilotos.at(-1).ms, "o mais rápido da casa pode ser batido, " + id);
  });
});

test("a física só usa contas que dão os mesmos bits em todos os motores", () => {
  for (const f of ["js/logic/rali.js", "js/data/rali.js"]) assert.doesNotMatch(fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), /\*\*|Date|performance|Math\.(?!abs|ceil|floor|max|min|round|sqrt)\w+/, f);
});

test("quem se perde, bate ou fica parado consegue sempre voltar à estrada", () => {
  emTodos((P, id) => { for (const passos of [90, 200, 400]) for (const vol of [-1, 0, 1]) {
    const c = B.partida(); for (let k = 0; k < 900; k++) B.passo(c, B.piloto(c, .8)); for (let k = 0; k < passos; k++) B.passo(c, B.comando(vol, 1, 0)); const onde = [id, passos, vol].join(" "); assert.ok([c.x, c.z, c.y, c.v].every(Number.isFinite), onde);
    B.passo(c, B.comando(0, 0, 0, true)); const s = c.s; for (let k = 0; k < 600; k++) B.passo(c, B.piloto(c, .8)); assert.ok(c.s > s + 60 && c.piso !== B.MATO && !c.contra, onde + ": " + JSON.stringify([s, c.s, c.piso]));
  } });
});

/* Rui, 25/12/2026: "hard to slow down and drift to Coners. When you hit a wall it's very wanky". */
test("trava-se depressa, a traseira foge a pedido e o muro nem roda o carro de repente nem o prende", () => {
  const P = B.usa("xisto"), anda = (v, ang, cmd, n) => { const c = B.novo(1000, 0, v), a = P.h[1000] + ang; c.h = a; c.vx = Math.cos(a) * v; c.vz = Math.sin(a) * v; let h = a, roda = 0, bate = 0, beta = 0; for (let k = 0; k < n; k++) { B.passo(c, cmd(k)); roda = Math.max(roda, Math.abs(c.h - h)); h = c.h; bate = Math.max(bate, c.bate); beta = Math.max(beta, Math.abs(c.beta)); } return { c, roda, bate, beta }; };
  const reta = anda(40, 0, () => B.comando(0, 0, 1), 70).c; assert.ok(reta.v < 14 && reta.s < 1035, `travar: ${reta.v} m/s aos ${reta.s} m`);
  const foge = anda(25, 0, k => B.comando(-1, k < 18 ? 0 : 1, k < 18 ? 1 : 0), 40); assert.ok(foge.beta > .5, "a traseira não foge: " + foge.beta);
  for (const graus of [15, 30, 50, 70, 85, -40]) for (const v of [15, 30]) { const { c, roda, bate } = anda(v, graus / 57.3, () => B.comando(0, 1, 0), 240), onde = `${graus}° a ${v} m/s`; assert.ok(bate > 1, onde + ": não bateu"); assert.ok(roda < .062, `${onde}: rodou ${roda * 57.3}° num passo`); assert.ok(c.s > 1060 && c.v > 8, `${onde}: ficou preso, ${c.s} m a ${c.v} m/s`); }
  /* a traseira que encosta ao muro de fora não acaba com a derrapagem nem com o andamento */
  const s0 = P.notas.find(t => t.s > 690 && t.tipo === "curva").s + 14 | 0, lado = Math.sign(P.k[s0]), c = B.novo(s0, -lado * ((lado > 0 ? P.esq : P.dir)[s0] - 2.4), 24), h = P.h[s0]; c.vx = Math.cos(h - lado * .2) * 24; c.vz = Math.sin(h - lado * .2) * 24; c.h = h + lado * .32; c.vol = lado; c.solto = c.ac = 1; let toca = 0;
  for (let k = 0; k < 48; k++) { B.passo(c, B.comando(lado * .9, 1, 0)); toca = Math.max(toca, c.bate); } assert.ok(toca > .5, "a traseira não chegou ao muro"); assert.ok(-lado * c.beta > .3 && c.v > 22, `a derrapagem acabou no muro: ${c.beta}, ${c.v} m/s`);
});

/* Rui, 25/12/2026: "The sliding in the rally game doesn't work properly", "Study the rally physics". Numa planície sem fim, para se ver a derrapagem inteira. */
const planicie = f => { const P = B.usa("planalto"), guarda = {}; for (const k of ["x", "z", "y", "tx", "tz", "h", "k", "sobe", "lomba", "meia", "esq", "dir", "chao"]) guarda[k] = P[k].slice(); try { for (const k of ["z", "y", "tz", "h", "k", "sobe", "lomba"]) P[k].fill(0); P.tx.fill(1); for (const k of ["meia", "esq", "dir"]) P[k].fill(1e6); P.x.forEach((v, i) => { P.x[i] = i; }); f(P); } finally { for (const k in guarda) P[k].set(guarda[k]); } };
const atravessado = c => { const a = c.h - Math.atan2(c.vz, c.vx); return Math.atan2(Math.sin(a), Math.cos(a)) * 57.3; };
test("a derrapagem começa ao largar ou travar a virar, segura-se com o volante e o acelerador, acaba a direito e nunca é um pião", () => planicie(P => {
  for (const [piso, de] of [[B.TERRA, 30], [B.ASFALTO, 24]]) { P.chao.fill(piso); for (const lado of [-1, 1]) for (const v of [17, 24, 32, 38]) for (const trava of [0, 1]) {
    const c = B.novo(1500, 0, v), l = [], onde = `piso ${piso}, ${v} m/s, ${trava ? "a travar" : "a largar"}, lado ${lado}: `; for (let k = 0; k < 150; k++) { B.passo(c, B.comando(k < 96 ? lado : 0, k < 21 ? 0 : 1, k < 21 ? trava : 0)); l.push(lado * atravessado(c)); }
    const mais = Math.max(...l), menos = Math.min(...l.slice(33, 96)), fim = Math.max(...l.slice(144).map(Math.abs)); assert.ok(mais > de && mais < 50, onde + "chegou a " + mais); assert.ok(menos > de * .85, onde + "não se segurou, " + menos); assert.ok(l[107] > l[95] * .7, onde + `acabou de repente, ${l[95]} e ${l[107]}`); assert.ok(fim < 5 && Math.min(...l) > -3, onde + "não acabou direita, " + fim); assert.ok(c.v > v * .95, onde + "saiu a " + c.v);
  }
  let sem = 7; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647; for (const v of [8, 25, 45, 65]) for (let r = 0; r < 60; r++) { const c = B.novo(1500, 0, v); let m = null, falta = 0; for (let k = 0; k < 400; k++) { if (falta-- <= 0) { falta = 6 + rnd() * 50; const q = rnd(); m = [[-1, 1, 0, -.6, .6][Math.floor(rnd() * 5)], q < .5 ? 1 : 0, q > .75 ? 1 : 0]; } B.passo(c, B.comando(...m)); if (c.v > 7) assert.ok(Math.abs(atravessado(c)) < 55, `piso ${piso}, ${v} m/s: ${atravessado(c)}° com ${m}`); } } }
}));

/* Rui, 25/12/2026: "add handbrake to rally game". Puxa-se com o volante virado, larga-se e acelera-se. */
test("o travão de mão roda o carro: quanto mais tempo puxado, mais ele roda e mais andamento perde; largado, sai para onde aponta e nunca é um pião", () => planicie(P => {
  for (const piso of [B.TERRA, B.ASFALTO]) { P.chao.fill(piso); for (const lado of [-1, 1]) for (const v of [12, 17, 24, 32]) {
    const anda = (passos, mao) => { const c = B.novo(1500, 0, v), l = []; let ganha = 0; for (let k = 0; k < 150; k++) { const antes = c.mao === 1 ? c.v : 99; B.passo(c, B.comando(lado * (k < passos ? 1 : k < passos + 30 ? .3 : 0), k < passos ? 0 : 1, 0, false, mao && k < passos)); if (c.mao === 1) ganha = Math.max(ganha, c.v - antes); l.push(lado * atravessado(c)); } return { mais: Math.max(...l), menos: Math.min(...l), fim: Math.abs(l.at(-1)), rumo: lado * Math.atan2(c.vz, c.vx) * 57.3, v: c.v, ganha }; };
    const sem = anda(30, false), toque = anda(18, true), puxao = anda(30, true), r = `piso ${piso}, ${v} m/s, lado ${lado}: ` + JSON.stringify({ sem, toque, puxao });
    assert.ok(toque.mais > 28 && toque.mais < 50 && puxao.mais > toque.mais + 10 && puxao.mais < 75, r); assert.ok(puxao.rumo > toque.rumo + 12 && puxao.rumo > sem.rumo + (v < 15 ? 6 : 15), r + " (sem: o mesmo tempo só a largar o acelerador)"); assert.ok(puxao.v < toque.v && toque.ganha <= 0 && puxao.ganha <= 0, r); for (const q of [toque, puxao]) assert.ok(q.fim < 3 && q.menos > -3, r);
  }
  let sem = 11; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647; for (const v of [6, 14, 25, 45, 65]) for (let r = 0; r < 60; r++) { const c = B.novo(1500, 0, v); let m = null, falta = 0; for (let k = 0; k < 400; k++) { if (falta-- <= 0) { falta = 4 + rnd() * 50; const q = rnd(); m = [[-1, 1, 0, -.6, .6][Math.floor(rnd() * 5)], q < .5 ? 1 : 0, q > .75 ? 1 : 0, false, rnd() < .35]; } B.passo(c, B.comando(...m)); assert.ok([c.x, c.z, c.v, c.r, c.h].every(Number.isFinite), `piso ${piso}, ${v} m/s: ${m}`); if (c.v > 7) assert.ok(Math.abs(atravessado(c)) < 100, `piso ${piso}, ${v} m/s: ${atravessado(c)}° com ${m}`); } } }
}));

/* Quem joga não é um piloto: trava e vira às cegas um instante, depois vira para onde a estrada vai, com 0,17 s de atraso, e levanta o pé quando vai depressa demais.
   Antes, o carro endireitava-se de repente e cada curva saía em três ou quatro derrapagens pequenas. */
test("uma pessoa com o polegar faz as curvas apertadas numa derrapagem comprida, sem ir ao muro", () => {
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), volta = a => Math.atan2(Math.sin(a), Math.cos(a)), dura = []; let curvas = 0, muro = 0, torto = 0;
  emTodos(P => {
    const c = B.partida(), ns = P.notas.filter(n => n.tipo === "curva" && n.n <= 4 && n.ang >= 60); let j = 0;
    for (let q = 0; !c.ms && q < 14000 && j < ns.length; q++) {
      B.passo(c, B.piloto(c, .86)); const n = ns[j]; if (c.s <= n.s - 2) continue; j++; if (c.ar || c.s > n.s + 6) continue;
      const g = { ...c }, olha = [], pressa = []; let gas = false, trava = false, desde = -1, bate = 0; curvas++;
      for (let k = 0; k < 330 && g.s < n.s + n.ang * 1.1 + 25; k++) {
        const i = Math.min(P.n - 1, g.i + Math.round(6 + g.v * .5)); olha.push(3.2 * volta(Math.atan2(P.z[i] - g.z, P.x[i] - g.x) - Math.atan2(g.vz, g.vx))); pressa.push(P.vi[Math.min(P.n - 1, g.i + Math.round(g.v * .3))] * .86 - g.v);
        let vol = n.lado * .8, ac = 0, tr = 1; if (k >= 18) { const a = olha[k - 10], s = pressa[k - 13]; if (gas) gas = s >= -1 && Math.abs(a) <= 1.4; else gas = s > 1 && Math.abs(a) < 1.1; trava = trava ? s <= -1.5 : s < -5; vol = lim(a, -1, 1); ac = gas && !trava ? 1 : 0; tr = trava ? 1 : 0; }
        B.passo(g, B.comando(vol, ac, tr)); const b = Math.abs(atravessado(g)); bate = Math.max(bate, g.bate); if (b > 15) { torto++; if (desde < 0) desde = k; } else if (b < 8 && desde >= 0) { dura.push((k - desde) / 60); desde = -1; }
      } if (desde >= 0) dura.push(1); if (bate > 6) muro++;
    }
  });
  dura.sort((a, b) => a - b); const r = `${curvas} curvas, ${dura.length} derrapagens de ${dura[dura.length >> 1]} s a meio, ${(torto / 60 / curvas).toFixed(2)} s atravessado por curva, ${muro} no muro`;
  assert.ok(curvas > 60 && dura.length < curvas * 2 && dura[dura.length >> 1] > 1 && torto / 60 / curvas > 1.6 && muro < curvas * .08, r);
});

/* As mesmas mãos imprecisas nos ganchos, com o jeito que o jogo dá a virar: puxam o travão de mão um pouco depois de virar, largam-no 0,17 a 0,2 s depois de verem o nariz a apontar para a saída, e só então chegam ao acelerador.
   As da terceira linha chegam 20% depressa demais e só usam o travão de mão: com ele a travar pouco, iam em frente até ao muro de fora. */
test("nos ganchos, quem usa o travão de mão com o polegar roda mais o carro e ganha tempo, sem ir mais vezes ao muro nem ficar parado, mesmo quando chega depressa demais", () => {
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), volta = a => Math.atan2(Math.sin(a), Math.cos(a)), jeito = (g, v) => { if (g.v <= 7 || g.contra) return v; const a = Math.abs(v); v = Math.sign(v) * (a * .62 + a * a * .38); if (a < .2) v += lim(B.piloto(g, 1, g.d).vol, -.1, .1) * (1 - a / .2); return v + lim(B.piloto(g, 1).vol - v, -.3, .3) * .5 * Math.min(1, Math.abs(v) / .2); }, nada = () => [0, 1].map(() => ({ n: 0, t: 0, muro: 0, parado: 0, ang: [] })), certas = nada(), quentes = nada();
  emTodos(P => {
    const c = B.partida(), ns = P.notas.filter(n => n.tipo === "curva" && n.n <= 2 && n.ang >= 90); let j = 0;
    for (let q = 0; !c.ms && q < 14000 && j < ns.length; q++) {
      B.passo(c, B.piloto(c, .86)); const n = ns[j]; if (c.s <= n.s - 2) continue; j++; if (c.ar || c.s > n.s + 6) continue;
      for (const [atraso, puxa, demais] of [[10, 16, 1], [12, 27, 1], [10, 0, 1.2]]) for (const mao of [0, 1]) {
        const g = { ...c, vx: c.vx * demais, vz: c.vz * demais, v: c.v * demais }, olha = [], pressa = [], basta = [], fim = Math.min(P.meta - 1, n.fim + 25), r = (demais > 1 ? quentes : certas)[mao]; let gas = false, trava = false, fase = 0, desde = 0, bate = 0, ang = 0, k = 0, lento = 0;
        for (; k < 480 && g.s < fim; k++) {
          const i = Math.min(P.n - 1, g.i + Math.round(6 + g.v * .5)), s = Math.min(P.n - 1, g.i + 21), antes = l => l[Math.max(0, k - atraso)]; olha.push(3.2 * volta(Math.atan2(P.z[i] - g.z, P.x[i] - g.x) - Math.atan2(g.vz, g.vx))); pressa.push(P.vi[Math.min(P.n - 1, g.i + Math.round(g.v * .3))] * .86 - g.v); basta.push(n.lado * volta(Math.atan2(P.z[s] - g.z, P.x[s] - g.x) - g.h) < 0 || -g.beta * n.lado > 1.2);
          if (mao && !fase && k >= puxa) fase = 1; if (fase === 1 && (antes(basta) && k > puxa + atraso || g.v < 5)) { fase = 2; desde = k; }
          let vol = n.lado * .8, ac = 0, tr = 1; if (fase === 1) tr = 0; else if (k >= 18) { const a = antes(olha), q = pressa[Math.max(0, k - atraso - 3)]; if (gas) gas = q >= -1 && Math.abs(a) <= 1.4; else gas = q > 1 && Math.abs(a) < 1.1; trava = trava ? q <= -1.5 : q < -5; vol = lim(a, -1, 1); const chega = fase !== 2 || k - desde >= 6; ac = chega && gas && !trava ? 1 : 0; tr = chega && trava ? 1 : 0; }
          B.passo(g, B.comando(fase === 1 ? n.lado * .9 : jeito(g, vol), ac, tr, false, fase === 1)); bate = Math.max(bate, g.bate); ang = Math.max(ang, Math.abs(atravessado(g))); if (g.v < 4) lento++;
        } r.n++; r.t += k / 60; r.ang.push(ang); if (bate > 6) r.muro++; if (k >= 480 || lento > 20) r.parado++;
      }
    }
  });
  const conta = r => ({ n: r.n, t: r.t / r.n, ang: r.ang.sort((a, b) => a - b)[r.n >> 1], mais: r.ang.at(-1), muro: r.muro, parado: r.parado });
  for (const [l, folga] of [[certas, -.03], [quentes, .15]]) { const [sem, com] = l.map(conta), q = JSON.stringify({ sem, com }); assert.ok(sem.n >= 20, q); assert.ok(com.t < sem.t + folga && com.ang > sem.ang + 8 && com.mais < 80 && com.muro <= sem.muro && com.parado === 0, q); }
});

test("pôr o carro na estrada nunca compensa", () => {
  emTodos((P, id) => { const c = B.partida(); let k = 0, ganha = 0; while (!c.ms && k++ < 18000) { const s = c.s; B.passo(c, k % 240 ? B.piloto(c, .8) : B.comando(0, 1, 0, true)); if (k % 240 === 0) ganha = Math.max(ganha, c.s - s); } assert.ok(ganha < 3, `ganhou ${ganha} m, ${id}`); assert.ok(!c.ms || c.ms > P.pilotos[0].ms, id); });
});

/* O piloto mais rápido da casa, mas a puxar o travão de mão nos ganchos. */
const comMao = () => { const P = B.ideal(), c = B.partida(), log = []; let vezes = 0, antes = false; while (!c.ms && log.length < 18000) { const n = P.notas.find(q => q.tipo === "curva" && q.n <= 2 && c.s > q.s - 2 && c.s < q.s + 9), puxa = !!n && -c.beta * n.lado < 1, m = puxa ? B.comando(n.lado, 0, 0, false, true) : B.piloto(c, .94); if (puxa && !antes) vezes++; antes = puxa; log.push(B.codigo(m)); B.passo(c, m); } return { ms: c.ms, log: B.escreve(log), vezes }; };
test("os comandos gravados guardam o travão de mão, e uma passagem com ele repete-se ao milésimo nos seis troços", () => {
  const vistos = new Set(); for (let v = -40; v <= 40; v++) for (let a = 0; a < 5; a++) for (let t = 0; t < 5; t++) for (const mao of [false, true]) { const q = B.codigo(B.comando(v / 40, a / 4, t / 4, false, mao)), d = B.decifra(B.le(B.escreve([q]))[0]); assert.deepEqual([d.vol, d.ac, d.tr, d.mao, d.repor], [v / 40, a / 4, t / 4, mao, false]); vistos.add(q); }
  assert.equal(vistos.size, 4050); const r = B.decifra(2025); assert.deepEqual([r.repor, r.mao, vistos.has(2025)], [true, false, false]); assert.equal(B.le(B.escreve([4050])).length, 1); assert.equal(B.le(B.escreve([4051])), null);
  emTodos((P, id) => { const v = comMao(), r = B.repetir({ log: v.log }); assert.ok(v.ms && v.vezes > 0, id); assert.equal(r.ms, v.ms, id); assert.ok(Math.abs(v.ms - P.pilotos[3].ms) < 3000, `${id}: com o travão de mão nos ganchos faz ${v.ms}, sem ele ${P.pilotos[3].ms}`); });
});

test("quem volta à estrada a virar, a travar, sem acelerar ou com o travão de mão puxado fica com a mesma passagem que o servidor repete", () => {
  for (const [vol, ac, tr, mao] of [[.6, 1, 0, false], [0, 0, 1, false], [0, 0, 0, false], [.7, 0, 0, true]]) {
    B.usa("vinhas"); const c = B.partida(), log = []; for (let k = 0; k < 900; k++) { let m = B.piloto(c, .7); if (k === 700) m = B.comando(vol, ac, tr, true, mao); log.push(B.codigo(m)); B.passo(c, m); }
    const d = B.partida(); for (const q of log) B.passo(d, B.decifra(q)); assert.deepEqual([d.x, d.z, d.h, d.v], [c.x, c.z, c.h, c.v], `volante ${vol}, acelerador ${ac}, travão ${tr}, travão de mão ${mao}`);
  }
});

test("o servidor repete a passagem e recusa o que não bate certo", () => {
  B.usa("xisto"); const v = B.daCasa(.9), b = { jogo: "rali", modo: "xisto", tempo: Math.round(v.ms / 1000), ms: v.ms, log: v.log }, erro = o => validar({ ...b, ...o }, "2026-12-25").erro, r = validar(b, "2026-12-25");
  assert.equal(r.pontos, 600000 - v.ms); assert.equal(r.tempo, Math.round(v.ms / 1000)); assert.match(r.tab, /^xisto:\w{8,}$/);
  assert.equal(erro({ ms: v.ms - 1 }), "versão"); assert.equal(erro({ log: v.log.slice(0, -40) }), "passagem"); assert.equal(erro({ log: v.log + "AA" }), "passagem"); assert.equal(erro({ modo: "dia" }), "jogo"); assert.match(erro({ modo: "lua" }), /^(passagem|versão)$/, "uma passagem só vale no troço em que foi feita");
  for (const log of [null, 7, "", "á", ["AA"], {}, "__".repeat(9000), "AA".repeat(20000), v.log.slice(0, -1)]) assert.equal(erro({ log }), "passagem");
  const m = comMao(), com = { ms: m.ms, tempo: Math.round(m.ms / 1000), log: m.log }; assert.equal(validar({ ...b, ...com }, "2026-12-25").pontos, 600000 - m.ms, "com o travão de mão também vale"); assert.equal(erro({ ...com, ms: m.ms - 1 }), "versão"); assert.match(erro({ ...com, log: B.escreve(Array.from(B.le(m.log), q => q > 2025 ? q - 2026 : q)) }), /^(passagem|versão)$/, "e sem ele já não é a mesma");
  for (const log of ["A".repeat(B.LOG_MAX), B.escreve(Array(B.LOG_MAX / 2).fill(4050))]) { const t = performance.now(); validar({ ...b, log }, "2026-12-25"); assert.ok(performance.now() - t < 1500, "o pior pedido não prende o servidor"); }
});

test("o navegador tem gravado tudo o que diz e acaba cada nota antes da curva", () => {
  const dura = JSON.parse(fs.readFileSync("package.json", "utf8")) && fs.statSync("sons/rali-navegador.mp3").size; assert.ok(dura > 2e5 && dura < 7e5, "tamanho do som: " + dura);
  let fim = 0; for (const [t, [a, d]] of Object.entries(VOZ)) { assert.ok(a >= fim && d > .2 && d < 4.5, t); fim = a + d; } assert.ok(Math.abs(dura * 8 / 32000 - fim) < 1.5, "o índice é deste som");
  assert.deepEqual(Object.keys(VOZ).sort(), [...new Set(todas(TROCOS.map(id => { B.usa(id); return B.ideal(); })))].sort()); for (const l of Object.values(FALAS).flat()) assert.ok(VOZ[l], l);
  emTodos((P, id) => { /* com o piloto mais rápido, nenhuma nota se atropela e todas se acabam de ouvir antes da curva */
    const l = frases(P), c = B.partida(); let j = 0, livre = 0; assert.ok(l.length > 12, id); while (!c.ms) { B.passo(c, B.piloto(c, .94)); const f = l[j]; if (!f) continue; const [, d] = VOZ[f.texto]; assert.ok(c.s < f.s, `${id}: "${f.texto}" não chegou a dizer-se`); if (c.s >= f.s - avisa(c.v, d)) { const comeca = Math.max(c.t, livre), chega = c.t + (f.s - c.s) / Math.max(6, c.v); assert.ok(comeca + d < chega + .35, `${id}: "${f.texto}" acaba tarde demais`); livre = c.t + d; j++; } } assert.equal(j, l.length, id);
  });
});

test("as setas do navegador e o mapa viram para onde a estrada vira, em todas as curvas", () => {
  const volta = a => Math.atan2(Math.sin(a), Math.cos(a)), risco = t => t.match(/d="M([^"]+)"/)[1].split("L").map(q => q.split(" ").map(Number)), viras = l => l.slice(2).map((c, i) => volta(Math.atan2(c[1] - l[i + 1][1], c[0] - l[i + 1][0]) - Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0]))), soma = l => viras(l).reduce((a, b) => a + b, 0);
  for (const id of TROCOS) { const P = B.usa(id), de40 = []; for (let i = 0; i <= P.meta; i += 40) de40.push([P.x[i], P.z[i]]); const e = viras(de40), m = viras(risco(contorno(P, 2000, 2000))); e.forEach((v, i) => assert.ok(Math.abs(volta(v - m[i])) < .1, `${id}, aos ${i * 40 + 40} m o mapa vira ${m[i]} e a estrada ${v}`));
    for (const n of P.notas) { if (n.tipo !== "curva") continue; const l = []; for (let i = Math.round(n.s); i <= n.fim; i += 2) l.push([P.x[i], P.z[i]]); assert.equal(Math.sign(soma(l)), n.lado, `${id}, a estrada aos ${n.s} m`); assert.equal(Math.sign(soma(risco(sinal(n)))), n.lado, `${id}, a seta aos ${n.s} m`); } }
});

const PARADO = { rpm: 6000, carga: 1, trava: 0, vel: 25, desliza: .2, solto: 1, agua: 0, ar: 0, dentro: 0, motor: 1, muro: 0, troca: 0, angulo: 0, mao: 0, molhado: 0 };
test("o motor não estala nem se cala com um número estragado", () => {
  const cheia = (s, q) => Float32Array.from({ length: 48000 * s }, (_, i) => Math.sin(i * q) * .9), fitas = { rola: cheia(6, .11), cava: cheia(5, .19), pedras: cheia(3.2, .31), chia: cheia(6, .17), grito: cheia(4, .13) };
  const anda = (o, com) => { const m = new Motor(48000), e = new Float32Array(128), d = new Float32Array(128), v = { ...PARADO, ...o }; if (com) m.poe(fitas); let pico = 0, soma = 0, n = 0; for (let k = 0; k < 300; k++) { m.recebe(CAMPOS.map(c => v[c])); m.enche(e, d, 128); if (k > 80) for (const x of [e, d]) for (const q of x) { pico = Math.max(pico, Math.abs(q)); soma += q * q; n++; } } return { pico, forca: soma / n }; };
  for (const com of [false, true]) for (const o of [{}, { dentro: 1 }, { rpm: 7600, desliza: 1 }, { carga: 0 }, { agua: 1, muro: 1 }, { ar: 1, rpm: 7700 }, { trava: 1, carga: 0 }, { desliza: 1, angulo: -3, vel: 60 }, { solto: 0, desliza: 1, angulo: 3, mao: 1, molhado: 1, trava: 1 }]) { const r = anda(o, com); assert.ok(r.pico <= 1 && r.forca > 1e-6, JSON.stringify([o, com, r])); }
  assert.ok(anda({ motor: 0 }).forca < anda({}).forca * .5); const m = new Motor(48000), e = new Float32Array(128); m.recebe(CAMPOS.map(() => NaN)); m.enche(e, e, 128); assert.ok(e.every(Number.isFinite));
});

/* Cada gravação é aqui uma nota só dela, para se saber qual se ouve e com que força (as fitas tocam um pouco mais depressa ou mais devagar conforme o andamento). */
test("o chão ouve-se como se anda: a terra rola e salta para o lado para onde o carro foge, os pneus só chiam a escorregar, a travar a fundo ou com o travão de mão, e no ar cala-se tudo", () => {
  const SR = 48000, nota = (hz, s) => Float32Array.from({ length: SR * s }, (_, i) => .3 * Math.sin(2 * Math.PI * hz * i / SR)), BANDA = { rola: [230, 400], cava: [540, 800], chia: [1150, 1450], grito: [2150, 2800], pedras: [3800, 8800] };
  const n = 1920, janela = Float64Array.from({ length: n }, (_, i) => 1 - Math.cos(2 * Math.PI * i / n)), forca = (x, [de, ate]) => { let t = 0; for (let a = 0; a + n <= x.length; a += n) for (let hz = de; hz <= ate; hz += 50) { const w = 2 * Math.cos(2 * Math.PI * hz / SR); let p = 0, q = 0; for (let i = 0; i < n; i++) { const y = x[a + i] * janela[i] + w * p - q; q = p; p = y; } t += (p * p + q * q - w * p * q) / (n * n); } return t * n / x.length; };
  const ouve = (o, com = true, antes = null) => {
    const m = new Motor(SR), E = [], D = [], e = new Float32Array(128), d = new Float32Array(128), manda = q => { const v = { ...PARADO, motor: 0, dentro: 1, desliza: 0, ...q }; m.recebe(CAMPOS.map(c => v[c])); m.enche(e, d, 128); }; if (com) m.poe({ rola: nota(300, 6), cava: nota(700, 5), chia: nota(1500, 6), grito: nota(3000, 5), pedras: nota(7000, 3.2) });
    for (let k = 0; k < 150; k++) manda(antes || o); for (let k = 0; k < (antes ? 60 : 225); k++) { manda(o); E.push(...e); D.push(...d); } const r = { e: {}, d: {} }; for (const k in BANDA) { r.e[k] = forca(E, BANDA[k]); r.d[k] = forca(D, BANDA[k]); r[k] = r.e[k] + r.d[k]; } return r;
  };
  const T = { solto: 1 }, A = { solto: 0 }, foge = { desliza: 1, angulo: .6 }, vira = { ...foge, angulo: -.6 }, diz = JSON.stringify;
  const terra = ouve(T), dir = ouve({ ...T, ...foge }), esq = ouve({ ...T, ...vira }); assert.ok(terra.rola > 1e-3 && terra.pedras > 1e-4 && terra.cava < terra.rola * .1, "a direito a terra rola, as pedras batem e nada a escava: " + diz(terra));
  assert.ok(dir.cava > terra.rola * 1.5 && dir.rola < terra.rola && dir.pedras > terra.pedras * 1.5, "atravessado, as rodas escavam-na e saltam mais pedras: " + diz(dir)); assert.ok(dir.d.cava > dir.e.cava * 1.5 && esq.e.cava > esq.d.cava * 1.5, "e ela salta para o lado para onde o carro foge"); assert.ok(Math.max(dir.chia, dir.grito) < 2e-4, "na terra os pneus não chiam");
  const asf = ouve(A), adir = ouve({ ...A, ...foge }), aesq = ouve({ ...A, ...vira }), mao = ouve({ ...A, ...foge, mao: 1 }), trava = ouve({ ...A, trava: 1, carga: 0 }), agua = ouve({ ...A, ...foge, molhado: 1 });
  assert.ok(asf.chia < adir.chia * .02 && asf.rola < terra.rola * .05 && asf.pedras < terra.pedras * .02, "a direito, o asfalto não chia nem tem terra: " + diz(asf)); assert.ok(adir.chia > 5e-3 && aesq.chia > 5e-3 && adir.d.chia > adir.e.chia * 2 && aesq.e.chia > aesq.d.chia * 2, "a escorregar chia, para um lado e para o outro: " + diz([adir, aesq]));
  assert.ok(mao.grito > mao.chia && mao.grito > adir.grito * 2, "com o travão de mão chia de outra maneira: " + diz(mao)); assert.ok(trava.chia > asf.chia * 10 && trava.chia < adir.chia, "a travar a fundo chia menos: " + diz(trava)); assert.ok(agua.chia < adir.chia && agua.chia > adir.chia * .2, "molhado chia menos, mas chia: " + diz(agua));
  for (const q of [{ ...T, ...foge, ar: 1 }, { ...A, ...foge, mao: 1, ar: 1 }, { ...T, ...foge, vel: 0 }, { ...A, ...foge, mao: 1, vel: 0 }]) { const r = ouve(q); for (const k in BANDA) assert.ok(r[k] < 1e-5, "no ar e parado não há chão: " + diz([q, k, r[k]])); }
  assert.ok(ouve(T, true, { ...T, ar: 1 }).cava > terra.cava * 5, "ao aterrar salta terra"); assert.ok(ouve(A, true, { ...A, ar: 1 }).chia > asf.chia * 2, "e no asfalto os pneus dão um guincho"); assert.ok(ouve(T, false).cava > 1e-4 && ouve({ ...A, ...foge }, false).chia > asf.chia * 1.5, "sem as gravações fica um ruído no lugar delas");
});

test("as gravações do chão estão onde o índice diz e pesam pouco", () => {
  const pesa = fs.statSync("sons/rali-chao.mp3").size; assert.ok(pesa > 2e5 && pesa < 3.5e5, "tamanho do som: " + pesa); assert.deepEqual(Object.keys(CHAO), ["rola", "cava", "pedras", "chia", "grito"]);
  let fim = 0; for (const [k, [a, d]] of Object.entries(CHAO)) { assert.ok(a > fim && d > 3, k); fim = a + d; } assert.ok(Math.abs(pesa * 8 / 64000 - fim) < 1, "o índice é deste som"); assert.ok(Math.abs(CHAO.pedras[1] / .2 - Math.round(CHAO.pedras[1] / .2)) < 1e-6, "as pedras vêm de .2 em .2 s");
});

test("de pé: menu, contagem, uma passagem guardada, medalha, resultado, ranking e saída limpa", async () => {
  const { p, erros } = await abre({}); assert.equal(await p.locator(".ra").getAttribute("data-lado"), "alto"); assert.deepEqual(await p.locator(".ra-linha b").allTextContents(), ["Sebastião Lobo", "Sebastião Ogiva", "Tomás Maquineiro", "Pedro Solberga", "Tu"]); assert.equal(await p.locator('.ra-linha[aria-checked="true"] b').textContent(), "Pedro Solberga");
  await p.getByRole("button", { name: "Arrancar" }).click(); assert.equal(await p.evaluate(() => J().modo), "partida"); await p.locator(".ra-conta b").first().waitFor(); assert.equal(await p.evaluate(() => J().C.s), B.partida().s, "na contagem o carro não anda");
  let r; for (let k = 0; k < 30; k++) { r = await avanca(p, 500, .82); if (r.modo === "fim") break; } B.usa("xisto"); const P = B.ideal(); assert.ok(r.modo === "fim" && r.ms < P.pilotos[1].ms && r.ms > P.pilotos[2].ms, JSON.stringify(r)); assert.ok(await p.locator(".ra-painel").isHidden(), "primeiro vê-se a chegada"); await p.locator(".ra.resultado .ra-painel").waitFor({ timeout: 30000 });
  const M = await guardado(p, "rali"), v = await guardado(p, "rali:passagem:xisto"), T = M.trocos.xisto; assert.equal(T.medalha, "Prata"); assert.equal(B.repetir(v).ms, T.melhor.ms, "a passagem guardada repete-se fora do browser"); assert.deepEqual(B.repetir(v).parciais, T.melhor.parciais); assert.equal((await guardado(p, "rank"))["rali:xisto"][0].score, 600000 - T.melhor.ms); assert.equal((await guardado(p, "stats")).rali.xisto.played, 1);
  const tempo = await p.evaluate(ms => Sala.gameById("rali").pts(600000 - ms), r.ms); assert.equal(await p.locator(".ra-capa h3").textContent(), tempo); assert.match(await p.locator(".ra-sub").textContent(), /Medalha de prata\. Bateste Tomás Maquineiro/); assert.equal(await p.locator(".ra-fim tr").count(), 3); assert.equal(await p.locator('.ra-linha[aria-checked="true"] b').textContent(), "Sebastião Ogiva", "a seguir persegue-se o próximo");
  await p.getByRole("button", { name: "Outra vez" }).click(); assert.ok(await p.locator(".ra-painel").isHidden()); await avanca(p, 60, .5); await p.locator('[data-a="pausa"]').click(); await p.getByRole("button", { name: "Terminar" }).click(); assert.equal(await p.evaluate(() => J().modo), "menu");
  await p.evaluate(() => Sala.showRanking("rali")); assert.match(await p.locator("#modal-body table").textContent(), new RegExp(tempo.replace(".", "\\."))); await p.evaluate(() => Sala.modal.close(true));
  await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="rali"]').waitFor(); assert.match(await p.locator('.mn-tile[data-g="rali"]').textContent(), /Prata/); assert.equal(await p.evaluate(() => document.documentElement.className.includes("ra-") || !!document.querySelector(".ra")), false); assert.deepEqual(erros, []);
});

test("deitado, com o que está guardado estragado: dois dedos, pausa, câmaras, teclado e rodar o ecrã", async () => {
  const { p, c, erros } = await abre({ deitado: true, guardado: { rali: { opc: { ajuda: "normal", rival: "<b>", volante: 3 }, trocos: { xisto: "x", lua: { melhor: { ms: -4 }, medalha: "<i>" } }, troco: "../x", escala: -4 }, "rali:passagem:xisto": { log: "zz" } } }); assert.equal(await p.locator(".ra").getAttribute("data-lado"), "largo");
  await p.getByRole("button", { name: "Arrancar" }).click(); await avanca(p, 200, .8); await p.evaluate(() => { J().usa({}); J().avanca(0, 0); });
  const cdp = await c.newCDPSession(p), dedos = (type, l) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: l.map(([id, x, y]) => ({ id, x, y })) }), pede = () => p.evaluate(() => { for (let k = 0; k < 12; k++) J().pede(); return { ...J().pede() }; });
  const [vx, vy, tx, ty] = await p.evaluate(() => [".ra-leme", ".ra-pedal.trava"].flatMap(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  await dedos("touchStart", [[1, vx, vy]]); await dedos("touchMove", [[1, vx + 40, vy]]); let m = await pede(); assert.ok(m.vol > .3 && m.ac > 0, JSON.stringify(m)); await dedos("touchStart", [[1, vx + 40, vy], [2, tx, ty]]); m = await pede(); assert.deepEqual([m.tr, m.ac], [1, 0]); await dedos("touchEnd", []); m = await pede(); assert.equal(m.tr, 0);
  await p.keyboard.press("Escape"); assert.equal(await p.evaluate(() => J().modo), "pausa"); const s = await p.evaluate(() => J().C.s); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => J().C.s), s, "em pausa nada anda"); await p.getByRole("button", { name: "Continuar" }).click(); await p.waitForFunction(() => J().modo === "corre", null, { timeout: 20000 });
  for (const q of ["capo", "cabina", "longe"]) { await p.keyboard.press("c"); assert.equal(await p.locator(".ra").getAttribute("data-camara"), q); assert.equal(await p.locator(".ra-vel").isVisible(), q !== "cabina", "na cabina a velocidade está no mostrador"); }
  await p.keyboard.down("ArrowLeft"); await p.keyboard.down("Space"); m = await pede(); assert.deepEqual([m.vol, m.mao, m.ac, m.tr], [-1, true, 0, 0], "o espaço puxa o travão de mão"); await p.keyboard.up("Space"); await p.keyboard.down("ArrowDown"); m = await pede(); assert.deepEqual([m.mao, m.ac, m.tr], [false, 0, 1]); await p.keyboard.up("ArrowLeft"); await p.keyboard.up("ArrowDown");
  await p.setViewportSize({ width: 375, height: 812 }); await p.locator('.ra[data-lado="alto"]').waitFor(); assert.ok(await p.evaluate(() => { const q = document.querySelector(".ra-tela"); return q.height > q.width && document.documentElement.scrollWidth <= innerWidth; })); assert.deepEqual(erros, []);
});

test("carrega-se no que se vê: cada comando desenhado faz o que mostra, em todos os telemóveis, dos dois lados e de todas as maneiras de virar", async () => {
  const { p, c, erros } = await abre({}), cdp = await c.newCDPSession(p); await p.getByRole("button", { name: "Arrancar" }).click(); await avanca(p, 300, .8); await p.evaluate(() => J().avanca(0, 0)); const faltas = [], vistos = {};
  for (const [width, height, top, right, bottom, left] of TELEMOVEIS) {
    await noEcra(p, cdp, [width, height, top, right, bottom, left]);
    for (const mao of ["esquerda", "direita"]) for (const volante of ["polegar", "botoes", "inclinar"]) for (const ajuda of ["manual", "normal", "facil"]) {
      const l = await p.evaluate(o => { J().usa(o); return [...document.querySelectorAll(".ra-leme, .ra-setas b, .ra-pedal, .ra-alavanca, .ra-vel, .ra-mapa, .ra-bts, .ra-rel, .ra-dif, .ra-notas div")].map(n => { const r = n.getBoundingClientRect(); return { nome: n.className.replace(/ra-pedal | on| mau| quase| bom| grande/g, "").replace("ra-alavanca", "mao"), x: r.left, y: r.top, w: r.width, h: r.height }; }).filter(r => r.w); }, { mao, volante, ajuda });
      const onde = [width + "x" + height, mao, volante, ajuda].join(" "), pontos = [], dedo = l.filter(r => /leme|^[ed]$|trava|acel|mao/.test(r.nome)), nele = (x, y) => l.some(r => r.nome === "mao" && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      for (const r of l) { if (r.x < left || r.y < top || r.x + r.w > width - right || r.y + r.h > height - bottom) faltas.push(onde + ": " + r.nome + " sai do ecrã"); for (const q of l) if (q !== r && r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h) faltas.push(onde + ": " + r.nome + " por cima de " + q.nome); }
      if (volante === "inclinar") { assert.deepEqual(dedo.map(r => r.nome), ["mao"], onde + ": o travão de mão é o único botão"); for (const y of [.3, .6, .95]) for (const x of [.04, .3, .48, .52, .7, .96]) if (!nele(width * x, height * y)) pontos.push([ajuda === "manual" && x > .5 ? "acel" : "trava", width * x, height * y]); }
      else { const q = dedo.find(r => r.nome === (ajuda === "manual" ? "acel" : "trava")), a = dedo.find(r => r.nome === "mao"); pontos.push(["mao", a.x + a.w / 2, a.y - 8], [q.nome, q.x + q.w / 2, a.y - 20], [q.nome, q.x + q.w / 2, a.y - 60]); } /* quem pousa o dedo mais acima do que o travão de mão continua a acelerar ou a travar */
      for (const r of dedo) if (r.nome === "ra-leme") pontos.push(["e", r.x + 16, r.y + r.h / 2], ["d", r.x + r.w - 16, r.y + r.h / 2]); else { assert.ok(r.w >= 44 && r.h >= 44, onde + ": " + r.nome + " pequeno demais"); for (const [fx, fy] of [[.5, .5], [.03, .03], [.97, .97]]) pontos.push([r.nome, r.x + r.w * fx, r.y + r.h * fy]); }
      const deu = await p.evaluate(l => l.map(([, x, y]) => { const n = document.elementFromPoint(x, y), vai = q => n.dispatchEvent(new PointerEvent(q, { pointerId: 7, pointerType: "touch", clientX: x, clientY: y, bubbles: true })); vai("pointerdown"); for (let k = 0; k < 20; k++) J().pede(); const m = { ...J().pede() }; vai("pointerup"); return m; }), pontos);
      deu.forEach((m, k) => { const [nome, x, y] = pontos[k], fez = { e: m.vol < 0, d: m.vol > 0, trava: m.tr > .9 && m.ac < .1, acel: m.ac > .9 && m.tr < .1, mao: m.tr < .1 && m.ac < .1 }[nome]; vistos[nome] = 1; if (!fez || m.mao !== (nome === "mao")) faltas.push(onde + ": " + nome + " em " + Math.round(x) + "," + Math.round(y) + " deu " + JSON.stringify(m)); });
    }
  }
  assert.deepEqual([...new Set(faltas)], []); assert.deepEqual(Object.keys(vistos).sort(), ["acel", "d", "e", "mao", "trava"]); assert.deepEqual(erros, []);
});

test("o travão de mão no jogo: o polegar sobe do acelerador até ele sem levantar, ninguém o puxa por acaso, as rodas de trás param, o comando de jogos também o tem, e a novidade só se diz uma vez", async () => {
  const jogou = { vezes: 9, trocos: {} }, { p, c, erros } = await abre({ guardado: { rali: jogou } }), dica = () => p.locator(".ra-dica").textContent(); await p.getByRole("button", { name: "Arrancar" }).click(); assert.match(await dica(), /^Novo: o travão de mão, por cima dos pedais\./);
  await avanca(p, 260, .8); await p.evaluate(() => { J().usa({ ajuda: "manual", volante: "polegar", mao: "esquerda" }); J().avanca(0, 0); });
  const cdp = await c.newCDPSession(p), dedos = (type, l) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: l.map(([id, x, y]) => ({ id, x, y })) }), pede = () => p.evaluate(() => { const { mao, ac, tr } = J().pede(); return [mao, ac, tr, document.querySelector(".ra-alavanca").classList.contains("on")]; }), [A, T, M] = await p.evaluate(() => [".acel", ".trava", ".ra-alavanca"].map(s => { const r = document.querySelector(s.startsWith(".ra") ? s : ".ra-pedal" + s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, cima: r.top, baixo: r.bottom }; }));
  await dedos("touchStart", [[1, A.x, A.y]]); assert.deepEqual(await pede(), [false, 1, 0, false]); await dedos("touchMove", [[1, A.x, M.baixo + 3]]); assert.deepEqual(await pede(), [false, 1, 0, false], "à beira dele ainda acelera"); await dedos("touchMove", [[1, A.x, M.y]]); assert.deepEqual(await pede(), [true, 0, 0, true], "em cima dele puxa-o"); await dedos("touchMove", [[1, A.x, A.y]]); assert.deepEqual(await pede(), [false, 1, 0, false], "e volta a acelerar"); await dedos("touchMove", [[1, T.x, T.y]]); assert.deepEqual(await pede(), [false, 0, 1, false]); await dedos("touchEnd", []); assert.deepEqual(await pede(), [false, 0, 0, false]);
  const roda = await p.evaluate(() => { const { s, menu } = J(), B = SalaLogica.rali, c = B.novo(300, 0, 20), anda = n => { for (let k = 0; k < n; k++) { B.passo(c, B.comando(.5, 0, 0, false, true)); s.desenha(c, 1 / 60, null, null, false, 0); } return s.eu.rodas.map(r => r.r.rotation.z); }; menu(); const a = anda(12), b = anda(3); return a.map((v, j) => Math.abs(b[j] - v) > .01); });
  assert.deepEqual(roda, [true, true, false, false], "com ele puxado só as da frente rodam");
  await p.evaluate(() => { window.B = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); navigator.getGamepads = () => [{ connected: true, axes: [0, 0], buttons: B }]; dispatchEvent(new Event("gamepadconnected")); }); await p.getByRole("button", { name: "Arrancar" }).click(); assert.doesNotMatch(await dica(), /^Novo/, "à segunda já não é novidade"); await avanca(p, 260, .8); await p.evaluate(() => J().avanca(0, 0));
  for (const b of [2, 4, 5]) { await p.evaluate(b => { for (const q of B) q.value = 0; B[b].value = B[7].value = 1; }, b); await p.waitForFunction(() => J().pede().mao, null, { timeout: 20000 }); assert.equal((await pede())[1], 0, "com ele puxado não se acelera"); } await p.evaluate(() => { for (const q of B) q.value = 0; }); await p.waitForFunction(() => !J().pede().mao, null, { timeout: 20000 }); assert.equal((await guardado(p, "rali")).sugeriu, "mao"); assert.deepEqual(erros, []);
});

/* Onde a malha da serra, em quadrados de 5 m, fica por cima da estrada ou da berma: eram bicos de erva no meio do asfalto. */
const bicos = () => {
  const { s, P } = J(), q = {}, f = []; s.W.grupo.traverse(o => { if (o.meio) q[Math.floor(o.meio[0] / 60) + "," + Math.floor(o.meio[1] / 60)] = o.geometry.attributes.position.array; });
  const serra = (x, z) => { const a = Math.floor(x / 60), b = Math.floor(z / 60), g = q[a + "," + b]; if (!g) return -1e9; const u = (x - a * 60) / 5, v = (z - b * 60) / 5, i = Math.min(11, Math.floor(u)), j = Math.min(11, Math.floor(v)), r = u - i, t = v - j, h = (i, j) => g[(j * 13 + i) * 3 + 1]; return r + t < 1 ? h(i, j) + (h(i + 1, j) - h(i, j)) * r + (h(i, j + 1) - h(i, j)) * t : h(i + 1, j + 1) + (h(i, j + 1) - h(i + 1, j + 1)) * (1 - r) + (h(i + 1, j) - h(i + 1, j + 1)) * (1 - t); };
  for (let i = 5; i < P.n - 5; i += 2) for (const l of [-1, 1]) for (const d of [P.meia[i], (l > 0 ? P.dir : P.esq)[i] - .8, (l > 0 ? P.dir : P.esq)[i] - .1]) { const e = serra(P.x[i] - P.tz[i] * d * l, P.z[i] + P.tx[i] * d * l) - s.W.chao(i, d * l); if (e > .15) f.push(`${i} m, a ${(d * l).toFixed(1)} m do meio: ${e.toFixed(2)} m`); } return f.slice(0, 5);
};
/* As setas à beira das curvas apertadas, como as vê quem chega: pinta-se cada uma a sério, de 14 m antes, e vê-se nas riscas para que lado aponta (as de cima descem para a ponta, as de baixo sobem).
   Tem de ser o lado para onde a estrada vai, e têm de se ler todas: estiveram ao contrário nos seis troços, e meio escondidas nos muros e nas casas, até à sala-v64.
   Depois vai-se ver algumas por trás, com os faróis em cima delas: é chapa lisa, sem vermelho nenhum. Até à sala-v68 tinham seta dos dois lados, e por trás via-se ao contrário. */
const setas = () => {
  const { s, P } = J(), B = SalaLogica.rali, SETA = 13, L = 64, A = 48, gl = s.r.getContext(), px = new Uint8Array(L * A * 4), cam = s.cam.clone(), l = [], volta = a => Math.atan2(Math.sin(a), Math.cos(a)), lidas = { d: 0, e: 0 }; let ao = 0; let costas = 0, vermelho = 0, clara = 0; cam.clearViewOffset(); cam.aspect = L / A; cam.layers.set(5);
  const fotografa = (carro, m, x, y, z) => { window.pinta = false; s.salta(); s.desenha(carro, 1 / 60, null, null, false, 0); cam.position.set(P.x[m], P.y[m] + 1.3, P.z[m]); cam.lookAt(x, y, z); cam.fov = 2 * Math.atan(.42 / Math.hypot(x - P.x[m], z - P.z[m])) * 57.3; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    window.pinta = true; s.r.setRenderTarget(null); s.r.setViewport(0, 0, L / s.r.getPixelRatio(), A / s.r.getPixelRatio()); s.r.clear(); s.r.render(s.W.grupo.parent, cam); gl.readPixels(0, 0, L, A, gl.RGBA, gl.UNSIGNED_BYTE, px); window.pinta = false; };
  s.W.grupo.updateMatrixWorld(true); s.W.grupo.traverse(o => { const c = o.geometry && o.geometry.attributes.aC, q = c && o.geometry.attributes.position; if (c && c.itemSize === 4) for (let k = 0; k + 3 < c.count; k++) if (c.array[k * 4 + 3] === SETA) { o.layers.enable(5); const u = [0, 1, 2].map(e => q.getComponent(k + 1, e) - q.getComponent(k, e)), w = [0, 1, 2].map(e => q.getComponent(k + 2, e) - q.getComponent(k, e)), lado = Math.hypot(u[1] * w[2] - u[2] * w[1], u[0] * w[1] - u[1] * w[0]);
    l.push([...[0, 1, 2].map(e => (q.getComponent(k, e) + q.getComponent(k + 2, e)) / 2 + o.matrixWorld.elements[12 + e]), (u[1] * w[2] - u[2] * w[1]) / lado, (u[0] * w[1] - u[1] * w[0]) / lado]); k += 3; } });
  for (const [x, y, z, nx, nz] of l) {
    let i = 0, m = 1e9; for (let j = 0; j < P.n; j++) { const d = (P.x[j] - x) ** 2 + (P.z[j] - z) ** 2; if (d < m) { m = d; i = j; } } let g = 0; for (let j = Math.max(0, i - 8); j < Math.min(P.n - 1, i + 8); j++) g += volta(P.h[j + 1] - P.h[j]);
    fotografa(B.novo(Math.max(2, i - 20), 0, 9), Math.max(2, i - 14), x, y, z);
    let v = 0, t = 0; const G = (i, j) => px[((A - 1 - j) * L + i) * 4 + 1]; for (let j = 4; j < A - 4; j++) for (let i = 6; i < L - 6; i++) { const dx = G(i + 1, j) - G(i - 1, j), dy = G(i, j + 1) - G(i, j - 1); v += (j > A / 2 ? 1 : -1) * dx * dy; t += dx * dx; }
    const para = v / (t || 1); if (Math.abs(para) >= .25) { lidas[g > 0 ? "d" : "e"]++; if (para * g < 0) ao++; }
    const b = Math.min(P.n - 3, i + 14); if (costas > 3 || nx * (P.x[b] - x) + nz * (P.z[b] - z) > -6) continue; const k = B.novo(b, 0, 9); k.h += Math.PI; fotografa(k, b, x, y, z); costas++; /* de 14 m depois, a olhar para trás */
    for (let q = (A / 2 - 8) * L; q < (A / 2 + 8) * L; q++) if (q % L > 26 && q % L < 38) { const [r, g] = [px[q * 4], px[q * 4 + 1]]; if (r > 70 && r > g * 1.9) vermelho++; if (r > 45) clara++; }
  } return { sinais: l.length, lidas, ao, costas, vermelho, clara };
};
test("os seis troços montam-se e correm sem erros; no Montado chove só no fim, e quem pediu menos movimento não vê relâmpagos", async () => {
  const { p, erros } = await abre(); await p.emulateMedia({ reducedMotion: "reduce" }); for (const id of [...TROCOS.slice(1), "xisto"]) { await escolhe(p, id); assert.ok(await p.evaluate(() => J().s.W.grupo.children.length > 20), id); assert.deepEqual(await p.evaluate(bicos), [], id + ": a serra fura a estrada"); const q = await p.evaluate(setas); assert.ok(q.lidas.d > 1 && q.lidas.e > 1 && q.lidas.d + q.lidas.e === q.sinais && q.ao === 0, id + ": setas da estrada ao contrário ou escondidas, " + JSON.stringify(q)); assert.ok(q.costas > 1 && q.clara > q.costas * 20 && q.vermelho === 0, id + ": veem-se setas nas costas das placas, " + JSON.stringify(q)); }
  await p.evaluate(() => { location.hash = ""; }); await p.locator(".mn-tile").first().waitFor(); await p.evaluate(() => { location.hash = "#/rali"; }); await p.locator('.ra[data-modo="menu"]').waitFor({ timeout: 90000 });
  for (const id of ["montado", "costa", "vinhas"]) {
    await escolhe(p, id); await p.getByRole("button", { name: "Arrancar" }).click(); const r = await p.evaluate(() => { const l = [], { s, P } = J(); let raio = 0; for (let k = 0; k < 90; k++) { J().avanca(150, .8); s.desenha(J().C, .5, null, null, false); raio = Math.max(raio, s.raio); if (J().modo !== "corre") break; l.push([J().C.s / P.L, s.chuva]); } return { l, raio }; });
    assert.equal(r.raio, 0, id); if (id === "montado") { assert.ok(r.l.filter(([s]) => s < .5).every(([, q]) => q === 0)); assert.ok(r.l.some(([s, q]) => s > .6 && q > .9)); } else assert.ok(r.l.every(([, q]) => q === 0), id); assert.ok(r.l.at(-1)[0] > .8, id); await p.evaluate(() => J().menu());
  }
  assert.deepEqual(erros, []);
});

test("cabe tudo: o menu, a dica, as notas, a pausa e o resultado veem-se inteiros em todos os ecrãs", async () => {
  const q = medalha => ({ medalha, melhor: { ms: 146543, parciais: [47000, 95000] } }), { p, c, erros } = await abre({ guardado: { "duelPass:off": true, rali: { trocos: { xisto: q("Bronze"), lua: q("Bronze"), planalto: q("Prata") } } } }), cdp = await c.newCDPSession(p), faltas = [];
  const percorre = async (fase, ve) => { for (const e of ECRAS) { const [width, height, top, right, bottom, left] = e; await noEcra(p, cdp, e); for (const x of await p.evaluate(ve, { x: left, y: top, X: width - right, Y: height - bottom, deitado: width > height })) faltas.push(`${fase} ${width}x${height}: ${x}`); } };
  const painel = e => {
    const f = [], q = s => [...document.querySelectorAll(s)].filter(n => n.offsetWidth), r = n => n.getBoundingClientRect(), nome = n => (n.querySelector("span, b") || n).textContent || n.getAttribute("aria-label"), toca = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const lado = r(q(".ra-lado")[0]), trocos = q(".ra-pistas button"), botoes = q(".ra-linha, .ra-acoes .btn"), rola = q(".ra-painel")[0], cabe = rola.scrollHeight <= rola.clientHeight + 1;
    for (const n of [...trocos, ...botoes]) { const b = r(n); if (b.left < e.x - 1 || b.right > e.X + 1) f.push(nome(n) + " sai para o lado"); if (n.scrollWidth > n.clientWidth + 2 || !n.matches(".ra-linha:first-child") && [...n.querySelectorAll("b")].some(t => t.scrollWidth > t.clientWidth)) f.push(nome(n) + " com o texto cortado"); if (b.top < e.y - 1 || b.bottom > e.Y + 1 && (cabe || !n.matches(".ra-linha"))) f.push(nome(n) + " sai em altura"); for (const t of q(".topbar .icon-btn")) if (toca(b, r(t))) f.push(nome(n) + " por baixo de um botão do canto"); }
    for (const n of trocos) { if (e.deitado && r(n).right > lado.left) f.push(nome(n) + " atrás do painel"); if (r(n).height < 44) f.push(nome(n) + " baixo demais para o dedo"); } const capa = q(".ra-capa > div")[0]; if (r(capa).top < e.y - 1 && (!e.deitado || cabe)) f.push("o título sai por cima"); for (const t of q(".topbar .icon-btn")) if (toca(r(q(".ra-capa h3")[0]), r(t))) f.push("o título por baixo de um botão do canto"); for (const n of q(".ra-fim th, .ra-fim td, .ra-fim caption")) if (e.deitado ? r(n).right > lado.left || r(n).bottom > e.Y + 1 : r(n).right > e.X + 1 || r(n).bottom > lado.top) f.push("setores: " + n.textContent + " fora do sítio"); return f;
  };
  await percorre("menu", painel); assert.equal(await p.locator(".ra-pistas button").count(), 6); await p.getByRole("button", { name: "Arrancar" }).click(); await avanca(p, 1200, .8); await p.evaluate(() => J().avanca(0, 0));
  await percorre("corrida", e => {
    const f = [], dica = document.querySelector(".ra-dica"), dif = document.querySelector(".ra-dif"), r = n => n.getBoundingClientRect(), toca = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; dif.textContent = "+12.3"; dif.className = "ra-dif mau grande";
    for (const n of document.querySelectorAll(".ra-notas div")) n.querySelector("b").outerHTML = '<b class="t">Gancho</b>'; for (const b of document.querySelectorAll(".ra-notas b")) if (r(b).width > b.parentNode.clientWidth) f.push("a palavra não cabe no sinal");
    for (const volante of ["polegar", "botoes", "inclinar"]) for (const ajuda of ["manual", "normal", "facil"]) for (const novo of [false, true]) for (const mao of ["esquerda", "direita"]) { /* a primeira dica de quem nunca jogou, e a do travão de mão para quem já jogava */
      const { M, usa, parte } = J(); usa({ volante, mao, ajuda }); M.vezes = novo ? 9 : 0; M.sugeriu = novo ? "" : "mao"; parte(); const b = r(dica), qual = [volante, ajuda, mao, novo ? "novo" : ""].join(" "); dif.textContent = "+12.3"; dif.className = "ra-dif mau grande"; if (!/travão de mão/.test(dica.textContent) || novo !== /^Novo/.test(dica.textContent)) f.push(`a dica (${qual}) diz: ${dica.textContent}`); if (b.left < e.x || b.right > e.X) f.push(`a dica (${qual}) sai do ecrã`);
      for (const n of document.querySelectorAll(".ra-rel, .ra-dif, .ra-notas div, .ra-mapa, .ra-vel, .ra-bts, .ra-leme, .ra-setas b, .ra-pedal, .ra-alavanca, .ra-metade span")) if (n.offsetWidth && toca(b, r(n))) f.push(`a dica (${qual}) tapa ${n.className}`);
    } for (const s of [".ra-rel", ".ra-bts", ".ra-notas .a"]) if (toca(r(dif), r(document.querySelector(s)))) f.push("a diferença por cima de " + s); return f;
  });
  await p.evaluate(() => J().usa({ volante: "polegar", mao: "esquerda", ajuda: "manual" })); await p.keyboard.press("Escape"); await p.locator('.ra[data-modo="pausa"]').waitFor(); await percorre("pausa", painel); await p.evaluate(() => { J().parte(); J().avanca(18000, .9); J().mostraFim(); }); await percorre("resultado", painel); await p.evaluate(() => J().menu()); await percorre("menu com recorde", painel);
  /* Num duelo, com a alcunha mais larga que há: na tabela acaba em reticências, por cima está inteira. */
  await p.evaluate(() => { location.hash = "#/d/" + Sala.duelCode.encode("rali", { d: "montado", b: "0001", s: 440000, t: 160, p: 0, w: 1 }, "WWWWWWWWWWWWWWWW"); }); await p.locator('.ra[data-modo="menu"] .ra-linha.amigo').waitFor({ timeout: 90000 }); await percorre("duelo", painel);
  await p.evaluate(() => { J().parte(); J().avanca(18000, .9); J().mostraFim(); Sala.modal.close(true); }); await percorre("fim do duelo", painel); assert.deepEqual(faltas.filter(f => !/W{16} com o texto cortado/.test(f)), []); assert.deepEqual(erros, []);
});

/* Rui, 25/12/2026: "fixes the jumps bug the model of the car when it lands and when it jumps". */
test("nos saltos o carro sai e cai sem se enterrar, sem estalar e sem rodas soltas do chão", async () => {
  const { p, erros } = await abre({}), mau = [];
  for (const id of ["planalto", "xisto"]) { if (id !== "xisto") await escolhe(p, id);
    mau.push(...await p.evaluate(() => {
      const { s, parte, menu, troco } = J(), B = SalaLogica.rali, f = []; s.r.render = () => {}; parte(); menu(); s.muda("longe"); s.salta();
      const c = B.partida(), k = s.eu; let a = null, voos = 0, voa = false; for (let n = 0; !c.ms && n < 12000; n++) {
        let queda = 0; for (let j = 0; j < 2; j++) { B.passo(c, B.piloto(c, .94)); queda = Math.max(queda, c.queda); } s.desenha({ ...c, queda }, 1 / 60, null, null, false, 0);
        const y = k.g.position.y - .02, q = 1.26 * Math.sin(k.m), frente = y + q - k.yf, tras = y - q - k.yt, ar = c.y - c.chao; if (ar > .5 && !voa) voos++; voa = ar > .5;
        if (frente < -.001 || tras < -.001) f.push(`${troco} ${c.s.toFixed(0)} m: enterrado ${frente.toFixed(3)} ${tras.toFixed(3)}`); if (!ar && frente > .12 && tras > .12) f.push(`${troco} ${c.s.toFixed(0)} m: a pairar`);
        if (a && Math.abs(k.m - a.m) * 57.3 > 1.6) f.push(`${troco} ${c.s.toFixed(0)} m: o nariz saltou ${((k.m - a.m) * 57.3).toFixed(1)}°`); if (a && Math.abs(y - c.y - a.y) > .08) f.push(`${troco} ${c.s.toFixed(0)} m: o carro saltou ${(y - c.y - a.y).toFixed(3)} m`); a = { m: k.m, y: y - c.y };
      } if (!voos) f.push(troco + ": nenhum salto"); return f.slice(0, 6);
    })); }
  assert.deepEqual(mau, []); assert.deepEqual(erros, []);
});

/* Até à sala-v57 o carro escorregava 38° e o ecrã mostrava 14°. As rodas da frente contraviram sozinhas quando as mãos não pedem o contrário; enquanto pedem, ficam com elas (direcoes.teste.mjs). */
test("o ecrã mostra a derrapagem verdadeira: o carro tão atravessado como na física e, com as mãos soltas, as rodas da frente viradas para onde ele vai", async () => {
  const { p, erros } = await abre({}), r = await p.evaluate(() => {
    const { s, parte, menu } = J(), B = SalaLogica.rali, o = []; s.r.render = () => {}; parte(); menu(); for (const cam of ["longe", "capo", "cabina"]) {
      s.muda(cam); s.salta(); const c = B.partida(), k = s.eu; let torto = 0, vezes = 0, contra = 0, mais = 0; for (let n = 0; !c.ms && n < 12000; n++) { B.passo(c, B.piloto(c, .94)); s.desenha(c, 1 / 60, null, null, false, 0); const a = k.g.rotation.y + c.h; torto = Math.max(torto, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); mais = Math.max(mais, Math.abs(c.beta)); if (Math.abs(c.beta) > .3 && !c.ar && c.vol * c.beta > -.03) { vezes++; if (k.ang * c.beta > 0) contra++; } }
      o.push({ cam, torto, vezes, contra: contra / vezes, mais }); } return o; });
  for (const x of r) { assert.ok(x.torto < .001, JSON.stringify(x)); assert.ok(x.vezes > 60 && x.mais > .5, "os pilotos da casa quase não derrapam: " + JSON.stringify(x)); assert.ok(x.contra > .95, JSON.stringify(x)); } assert.deepEqual(erros, []);
});

/* Rui, 23/12/2026, sobre o Bólide: "the motion sickness, it's horrible. The screen shake when you go over something, or you slow down, or you brake." Aqui também não pode haver. */
test("a imagem não treme: nos seis troços e nas três câmaras, a travar, nas valas e nos saltos, o andamento da câmara muda sem solavancos", async () => {
  const { p, erros } = await abre({}), mau = [];
  for (const id of TROCOS) { if (id !== "xisto") await escolhe(p, id); for (const [width, height] of [[393, 852], [852, 393]]) { await p.setViewportSize({ width, height }); await p.locator(`.ra[data-lado="${width > height ? "largo" : "alto"}"]`).waitFor();
    mau.push(...await p.evaluate(() => {
      const { s, parte, menu, troco } = J(), B = SalaLogica.rali, f = []; s.r.render = () => {}; parte(); menu();
      for (const cam of ["longe", "capo", "cabina"]) {
        const c = B.partida(), l = []; let antes = null, muda = null, baixo = 9; s.muda(cam); s.salta();
        for (let k = 0; !c.ms && k < 12000; k++) { B.passo(c, B.piloto(c, .88)); s.desenha(c, 1 / 60, null, null, false, 0); if (cam !== "longe") baixo = Math.min(baixo, s.cam.position.y - B.altura(J().P, c.s)); const e = s.cam.matrixWorld.elements, agora = [Math.atan2(-e[10], -e[8]), Math.asin(-e[9])], d = antes && [Math.atan2(Math.sin(agora[0] - antes[0]), Math.cos(agora[0] - antes[0])), agora[1] - antes[1]]; if (muda && k > 40) l.push([0, 1].map(q => Math.abs(d[q] - muda[q]) * 57.3 * innerHeight / s.cam.fov)); antes = agora; muda = d; }
        const [h, v] = [0, 1].map(q => { const x = l.map(y => y[q]).sort((a, b) => a - b); return [x[Math.floor(x.length * .95)], x.at(-1)]; }); if (h[0] > .9 || h[1] > 5 || v[0] > .6 || v[1] > 3) f.push(`${troco} ${innerWidth} ${cam}: ${[...h, ...v].map(a => a.toFixed(2)).join(" ")}`); if (baixo < .6) f.push(`${troco} ${innerWidth} ${cam}: a câmara passou a ${baixo.toFixed(2)} m da estrada`); /* num salto ficava por baixo dela */
      } return f;
    })); } }
  assert.deepEqual(mau, []); assert.deepEqual(erros, []);
});

test("vários troços: cada um tem o seu tempo, a sua medalha e o seu ranking, e o jogo reabre naquele em que se esteve", async () => {
  const { p, erros } = await abre({}); await escolhe(p, "lua"); await p.getByRole("button", { name: "Arrancar" }).click(); await avanca(p, 18000, .75); let M = await guardado(p, "rali"); assert.equal(M.troco, "lua"); assert.equal(M.trocos.lua.medalha, "Bronze"); assert.ok(!M.trocos.xisto.melhor); assert.ok((await guardado(p, "rank"))["rali:lua"]); assert.equal((await guardado(p, "rank"))["rali:xisto"], undefined);
  await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="rali"]').waitFor(); await p.evaluate(() => { location.hash = "#/rali"; }); await p.locator('.ra[data-modo="menu"] [data-troco="lua"][aria-checked="true"]').waitFor({ timeout: 90000 }); assert.equal(await p.locator('[data-troco="lua"] i').getAttribute("aria-label"), "Medalha: bronze"); assert.deepEqual(erros, []);
});

test("o motor e a voz ligam-se com as regras de segurança da página, e a voz desliga-se nas opções", async () => {
  const { p, erros } = await abre({ guardado: { settings: { sala3d: "nao", theme: "light", anim: "always", sound: true } } }); await p.getByRole("button", { name: "Arrancar" }).click(); await p.waitForFunction(() => J().som && J().som.vivo, null, { timeout: 20000 }); await p.evaluate(() => J().som.falas); assert.ok(await p.evaluate(() => J().som.diz("Direita quatro, cinquenta.")) > .8); assert.equal(await p.evaluate(() => J().som.fala), true); await p.evaluate(() => J().som.cala()); assert.equal(await p.evaluate(() => J().som.fala), false);
  assert.equal(await p.evaluate(() => J().som.chao), 1, "as gravações do chão chegam ao motor");
  const partes = await p.evaluate(async () => { const { CHAO } = await import(new URL("js/data/rali-chao.js", document.baseURI)), b = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await (await fetch("sons/rali-chao.mp3")).arrayBuffer()), d = b.getChannelData(0), forca = (a, z) => { let s = 0; const i = Math.round(a * 48000), j = Math.round(z * 48000); for (let k = i; k < j; k++) s += d[k] * d[k]; return Math.sqrt(s / (j - i)); }; return Object.entries(CHAO).map(([k, [a, t]]) => [k, forca(a, a + t), forca(a - .06, a - .03)]); });
  for (const [k, dentro, antes] of partes) assert.ok(dentro > .06 && antes < .02, "o bocado " + k + " não está onde o índice diz: " + dentro + ", " + antes);
  /* o que a página manda ao motor chega pela ordem que ele espera */
  const vai = await p.evaluate(async () => { const { CAMPOS } = await import(new URL("js/rali/motor.js", document.baseURI)), q = MessagePort.prototype.postMessage; let v; MessagePort.prototype.postMessage = function (m, ...r) { if (m instanceof Float32Array) v = m; return q.call(this, m, ...r); }; const manda = (e, ...r) => { J().som.anda({ v: 31, ac: 1, tr: 0, desliza: 1.2, piso: 1, ar: true, beta: -.5, mao: 1, ...e }, { rpm: 5100 }, ...r); return Object.fromEntries(CAMPOS.map((c, i) => [c, v[i]])); };
    const l = [manda({}, -1, false, .5, .25, 1), ...[{ v: 4 }, { v: 4, ac: 0 }, { v: 25 }].map(e => manda({ desliza: .1, piso: 0, ar: false, beta: 0, mao: 0, ...e }, 0, true, 1, .1, 0).desliza)]; MessagePort.prototype.postMessage = q; return l; });
  assert.ok(vai[1] > .8 && vai[2] < .05 && vai[3] < .05, "a arrancar a fundo as rodas patinam: " + vai.slice(1)); assert.deepEqual(vai[0], { rpm: 5100, carga: 1, trava: 0, vel: 31, desliza: 1, solto: 0, agua: 0, ar: 1, dentro: 0, motor: .5, muro: .25, troca: -1, angulo: -.5, mao: 1, molhado: 1 });
  await p.keyboard.press("Escape"); await p.getByRole("button", { name: "Opções" }).click(); await p.locator("#modal-body").getByText("Desligada", { exact: true }).click(); assert.equal((await guardado(p, "rali")).opc.voz, false); assert.deepEqual(erros, []);
});

test("sair enquanto carrega não deixa nada para trás", async () => {
  const { p, erros } = await pagina(A.b, A.url, { guardado: { "seenHelp:rali": true } }).then(r => { abertas.push(r.c); return r; }); await semPintar(p); await p.evaluate(() => { location.hash = "#/rali"; }); await p.locator(".ra-carrega").waitFor({ timeout: 60000 }); await p.evaluate(() => { location.hash = ""; }); await p.locator('.mn-tile[data-g="rali"]').waitFor(); await p.waitForFunction(() => !document.querySelector(".ra") && !document.documentElement.className.includes("ra-"), null, { timeout: 60000 }); assert.deepEqual(erros, []);
});
