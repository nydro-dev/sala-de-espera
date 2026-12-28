/* Sala de Espera — Dívida, a parte sem ecrã: o mapa de Delães (lido do ficheiro da freguesia, delaes/mapa-*.bin.gz), o carro, as paredes, o trânsito,
   quem anda a pé, quem persegue, o caminho mais curto e as missões. Não toca no ecrã, no armazenamento nem no relógio; o acaso vem de fora (semente).
   Metros e segundos. O chão é o plano x (este), z (sul), e y para cima; o rumo h cresce para a direita. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica = raiz.SalaLogica || {};
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, hip = Math.hypot, PI2 = Math.PI * 2;
  const giro = a => { a %= PI2; return a > Math.PI ? a - PI2 : a < -Math.PI ? a + PI2 : a; };
  const acaso = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const DT = 1 / 60;

  /* ---------- O mapa ----------
     Vem do ficheiro da freguesia (delaes/mapa-*.bin.gz), já aberto por quem chama: { vias, casas, rua, arv, esp, jogo, R, altura(x, z) }.
     Ruas: c é a classe (0 nacional, 1 principal, 2 rua, 3 serviço, 4 terra, 5 carreiro, 6 passeio), l a largura, P os pontos, S o caminho até cada um. */
  const CELA = 16; let M = null;
  const plano = L => { const o = new Float32Array(L.length * 2); L.forEach((p, i) => { o[i * 2] = p[0]; o[i * 2 + 1] = p[1]; }); return o; };
  function pontos(d, k = 10) { const o = new Float32Array(d.length); let x = 0, z = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; o[i] = x / k; o[i + 1] = z / k; } return o; }
  class Grelha {
    constructor(t) { this.t = t; this.m = new Map(); }
    chave(i, j) { return (i + 4096) * 8192 + j + 4096; }
    mete(k, v) { const l = this.m.get(k); if (l) l.push(v); else this.m.set(k, [v]); }
    /* um traço entra só nos quadrados por onde passa (e nos do lado, para não falhar cantos) */
    poe(x0, z0, x1, z1, v) { const t = this.t, dx = x1 - x0, dz = z1 - z0, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / t * 2)); let u = null; for (let k = 0; k <= n; k++) { const q = this.chave(Math.floor((x0 + dx * k / n) / t), Math.floor((z0 + dz * k / n) / t)); if (q !== u) { const l = this.m.get(q); if (!l || l[l.length - 1] !== v) this.mete(q, v); u = q; } } }
    perto(x, z, r, f) { const t = this.t; for (let i = Math.floor((x - r) / t); i <= Math.floor((x + r) / t); i++) for (let j = Math.floor((z - r) / t); j <= Math.floor((z + r) / t); j++) { const l = this.m.get(this.chave(i, j)); if (l) for (const v of l) f(v); } }
  }
  /* o que está de pé e trava um carro: raio de cada coisa; as árvores contam pelo tronco */
  const PES = { poste: .16, candeeiro: .12, lampiao: .12, postemt: .3, semaforo: .1, sinal: .05, pino: .12, banco: .45, ecoponto: .7, papeleira: .22, armario: .45, memorial: 1.4, estatua: .7, escultura: 1, projetor: .3 }, TRONCO = { ameixeira: .15, folhosa: .18, copada: .3, gigante: .6, mimosa: .2, fruta: .12, oliveira: .22, pinheiro: .24, eucalipto: .26, cipreste: .5, arbusto: .45 };
  const ABERTAS = new Set(["nada", "telheiro", "bomba", "jazigos"]); // cobertos onde se passa por baixo, e os jazigos, que têm muro à volta
  /* em que piso se anda, pelo nome da classe do chão */
  const PISO = {}; for (const [k, l] of Object.entries({ alcatrao: "asf asf2 laje laje2 lioz lancil passeio pav ilha piso valeta rec1 rec2", pedra: "cubo calc", terra: "caminho saibro terra terrac berma", erva: "campo relva ilharelva base terreno sintet", agua: "agua" })) for (const n of l.split(" ")) PISO[n] = k;
  const NIVEL = { cubo: .02, campo: .02, pav: .12, passeio: .12, calc: .12, laje: .12, laje2: .10, lioz: .14, relva: .10, saibro: .10, terra: .06, terreno: .06, rec1: .10, rec2: .10, ilha: .16, ilharelva: .22, lancil: .125, sintet: .03, piso: .04 };
  const PASSEIO = new Set(["passeio", "calc", "pav", "laje", "laje2", "lioz"]);
  function mapa(D) {
    if (!D) return M; const V = D.vias, gr = new Grelha(CELA), gp = new Grelha(CELA), ga = new Grelha(CELA);
    const ruas = V.r.map(([c, l, nome, f, a, b, d], i) => { const P = pontos(d, 20), n = P.length / 2, S = new Float32Array(n); for (let k = 1; k < n; k++) S[k] = S[k - 1] + hip(P[k * 2] - P[k * 2 - 2], P[k * 2 + 1] - P[k * 2 - 1]); return { i, c, l: l / 10, nome: nome ? V.nomes[nome - 1] : "", so: !!(f & 1), pedra: !!(f & 2), rot: !!(f & 4), a, b, P, S, n, L: S[n - 1], faixa: null }; });
    const nos = Array.from({ length: ruas.reduce((m, r) => Math.max(m, r.a, r.b), 0) + 1 }, () => ({ x: 0, z: 0, s: [] })); for (const r of ruas) { const p = nos[r.a], q = nos[r.b]; p.x = r.P[0]; p.z = r.P[1]; q.x = r.P[r.n * 2 - 2]; q.z = r.P[r.n * 2 - 1]; p.s.push({ r, d: 1, vai: r.b }); q.s.push({ r, d: -1, vai: r.a }); }
    for (const r of ruas) for (let k = 0; k < r.n - 1; k++) { const x0 = r.P[k * 2], z0 = r.P[k * 2 + 1], x1 = r.P[k * 2 + 2], z1 = r.P[k * 2 + 3]; gr.poe(x0, z0, x1, z1, { r, k, x0, z0, x1, z1 }); }
    /* paredes: q é 1 nas casas, 2 nos muros, 3 no fim do mapa; h, até que altura tapam a vista; g, meia grossura */
    const parede = (P, fecha, q, h, g = 0) => { const n = P.length / 2; for (let k = 0; k < (fecha ? n : n - 1); k++) { const j = (k + 1) % n, x0 = P[k * 2], z0 = P[k * 2 + 1], x1 = P[j * 2], z1 = P[j * 2 + 1]; if (x0 !== x1 || z0 !== z1) gp.poe(x0, z0, x1, z1, { x0, z0, x1, z1, q, h, g }); } }, pe = (x, z, r, t) => { const v = [x, z, r, t]; ga.poe(x, z, x, z, v); };
    const casas = []; for (const c of D.casas) { const P = plano(c.P); if (c.s !== "nada") casas.push({ s: c.s, P }); if (!ABERTAS.has(c.s)) parede(P, true, 1, 99); }
    const parados = []; for (const o of D.rua) {
      if (o.t === "carro") parados.push(Object.assign({ i: parados.length, x: o.x, z: o.z, h: o.h, q: o.f, vx: 0, vz: 0, r: 0, v: 0, dano: 0, bate: 0 }, FEITIOS[o.f] || FEITIOS[0])); else if (PES[o.t]) pe(o.x, o.z, PES[o.t], o.t);
      else if (o.t === "baliza") for (const s of [-1, 1]) pe(o.x + Math.cos(o.h + Math.PI / 2) * o.l / 2 * s, o.z + Math.sin(o.h + Math.PI / 2) * o.l / 2 * s, .08, o.t);
      else if (o.t === "paragem" || o.t === "banca") { const c = Math.cos(o.h), z = Math.sin(o.h), w = o.l / 2, d = o.t === "banca" ? .7 : .6; parede([o.x - z * w - c * d, o.z + c * w - z * d, o.x + z * w - c * d, o.z - c * w - z * d, o.x + z * w + c * d, o.z - c * w + z * d, o.x - z * w + c * d, o.z + c * w + z * d], true, 2, 2.3); }
      else if (o.t === "cabos") continue; else if (o.P) { if (o.h === undefined || o.t === "campas" || o.h > .22) parede(plano(o.P), o.t === "campas" || o.t === "portaria", 2, o.t === "portaria" ? 3 : o.t === "rede" ? .1 : o.t === "campas" ? 1.2 : o.h || 1, o.t === "sebe" ? (o.g || .7) * .42 : .1); } else if (o.A) parede(plano([o.A, o.B]), false, 2, o.h || 1.6, .06);
    }
    const A = D.arv; if (A) for (let i = 0; i < A.n; i++) if (A.e[i] < 128) pe(A.x[i], A.z[i], (TRONCO[D.esp[A.e[i]]] || .2) * (D.esp[A.e[i]] === "arbusto" ? 1 : A.h[i] ? lim(A.h[i] / 8 / 8, .7, 1.8) : 1), "arvore");
    const jogo = plano(D.jogo), limite = pontos(V.lim); parede(jogo, true, 3, 0);
    M = { R: D.R, altura: D.altura, classes: D.classes || [], classe: D.classe || (() => -1), ruas, nos, casas, parados, jogo, limite, gr, gp, ga, nomes: V.nomes, rio: V.rio.map(d => pontos(d)) };
    M.pisos = M.classes.map(n => PISO[n] || "erva"); M.niveis = M.classes.map(n => NIVEL[n] || 0); M.passeio = M.classes.map(n => PASSEIO.has(n));
    /* os carros parados também se procuram por quadrados, mas estes podem mudar de sítio */
    M.gc = new Grelha(CELA); for (const c of parados) M.gc.poe(c.x, c.z, c.x, c.z, c);
    /* as ruas que contam para "Conhecer Delães": com nome, de alcatrão, e pelo menos quarenta metros dentro da freguesia */
    const den = new Map(); for (const r of ruas) if (r.nome && r.c < 4) for (let s = 2; s < r.L; s += 4) { em(r, s, T); if (dentro(limite, T.x, T.z)) den.set(r.nome, (den.get(r.nome) || 0) + 4); } M.contam = [...den].filter(([, l]) => l >= 40).map(([n]) => n).sort((a, b) => a.localeCompare(b, "pt"));
    return M;
  }
  const altura = (x, z) => M.altura(x, z), nivel = (x, z) => M.niveis[M.classe(x, z)] || 0;
  /* o piso debaixo de um ponto: pela classe do chão, se já cá estiver; senão, pela rua mais perto */
  function pisoEm(x, z, q) { const p = M.pisos[M.classe(x, z)]; if (p) return p; return !q || q.fora > .9 ? "erva" : q.r.c > 3 ? "terra" : q.r.pedra ? "pedra" : "alcatrao"; }
  const T = {};
  function dentro(P, x, z) { let r = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if (P[i + 1] > z !== P[j + 1] > z && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) r = !r; return r; }
  /* O ponto de uma rua a s metros do princípio, e para onde ela aponta. */
  function em(r, s, o) { s = lim(s, 0, r.L); let a = 0, b = r.n - 1; while (b - a > 1) { const m = a + b >> 1; if (r.S[m] <= s) a = m; else b = m; } const l = r.S[b] - r.S[a] || 1, t = (s - r.S[a]) / l, P = r.P; o.x = P[a * 2] + (P[b * 2] - P[a * 2]) * t; o.z = P[a * 2 + 1] + (P[b * 2 + 1] - P[a * 2 + 1]) * t; o.tx = (P[b * 2] - P[a * 2]) / l; o.tz = (P[b * 2 + 1] - P[a * 2 + 1]) / l; return o; }
  /* A rua mais perto: { r, s, d (distância ao eixo), fora (quanto se está fora dela; negativo dentro) } */
  function rua(x, z, raio = 30, max = 5) { let m = null, mf = 1e9; M.gr.perto(x, z, raio, g => { if (g.r.c > max) return; const dx = g.x1 - g.x0, dz = g.z1 - g.z0, l2 = dx * dx + dz * dz || 1, t = lim(((x - g.x0) * dx + (z - g.z0) * dz) / l2, 0, 1), d = hip(x - g.x0 - dx * t, z - g.z0 - dz * t), f = d - g.r.l / 2; if (f < mf) { mf = f; m = m || {}; m.r = g.r; m.k = g.k; m.t = t; m.d = d; m.fora = f; m.tx = dx; m.tz = dz; } }); if (m) { const l = hip(m.tx, m.tz) || 1; m.tx /= l; m.tz /= l; m.s = m.r.S[m.k] + l * m.t; } return m; }

  /* ---------- O caminho mais curto ----------
     Pelas ruas onde passam carros; contra a mão custa mais, mas é permitido, porque quem joga também pode. */
  const RAPIDA = [1, 1.05, 1.25, 2, 2.6, 9, 40];
  function caminho(x, z, X, Z, soAlcatrao) {
    const max = soAlcatrao ? 3 : 4, A = rua(x, z, 160, max), B = rua(X, Z, 160, max); if (!A || !B) return null; const n = M.nos.length, d = new Float64Array(n).fill(1e12), de = new Array(n), feito = new Uint8Array(n), fila = new Set();
    const poe = (i, v, q) => { if (v < d[i]) { d[i] = v; de[i] = q; fila.add(i); } }, w = r => RAPIDA[r.c];
    if (A.r === B.r) return { P: troco(A.r, A.s, B.s), L: Math.abs(A.s - B.s) };
    poe(A.r.a, A.s * w(A.r), null); poe(A.r.b, (A.r.L - A.s) * w(A.r), null);
    while (fila.size) { let u = -1; for (const i of fila) if (u < 0 || d[i] < d[u]) u = i; fila.delete(u); feito[u] = 1; if (feito[B.r.a] && feito[B.r.b]) break; for (const e of M.nos[u].s) if (e.r.c <= max && !feito[e.vai]) poe(e.vai, d[u] + e.r.L * w(e.r) * (e.r.so && e.d < 0 ? 3 : 1), { u, e }); }
    const pa = d[B.r.a] + B.s * w(B.r), pb = d[B.r.b] + (B.r.L - B.s) * w(B.r); if (Math.min(pa, pb) > 1e11) return null; let i = pa < pb ? B.r.a : B.r.b; const partes = [troco(B.r, pa < pb ? 0 : B.r.L, B.s)]; while (de[i]) { const { u, e } = de[i]; partes.push(e.d > 0 ? troco(e.r, 0, e.r.L) : troco(e.r, e.r.L, 0)); i = u; } partes.push(troco(A.r, A.s, i === A.r.a ? 0 : A.r.L));
    const P = []; for (const t of partes.reverse()) for (const q of t) if (!P.length || hip(P[P.length - 1][0] - q[0], P[P.length - 1][1] - q[1]) > .3) P.push(q); let L = 0; for (let k = 1; k < P.length; k++) L += hip(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); return { P, L };
  }
  function troco(r, a, b) { const o = [], p = em(r, a, {}), q = em(r, b, {}); o.push([p.x, p.z]); if (a < b) { for (let k = 0; k < r.n; k++) if (r.S[k] > a && r.S[k] < b) o.push([r.P[k * 2], r.P[k * 2 + 1]]); } else for (let k = r.n - 1; k >= 0; k--) if (r.S[k] < a && r.S[k] > b) o.push([r.P[k * 2], r.P[k * 2 + 1]]); o.push([q.x, q.z]); return o; }

  /* ---------- O carro ----------
     Um utilitário leve de tração à frente: dois eixos, cada um com o seu pneu, que só tem uma certa força para repartir entre andar, travar e virar.
     vl é a velocidade para a frente e vt para o lado (direita positiva), no centro de gravidade, que fica à frente do meio. c.vol é a mão de quem conduz; c.delta, o ângulo das rodas. */
  const PISOS = { alcatrao: { mu: 1.02, rola: .014, pega: 1 }, pedra: { mu: .86, rola: .021, pega: .92 }, terra: { mu: .66, rola: .034, pega: .72 }, erva: { mu: .54, rola: .072, pega: .6 }, agua: { mu: .42, rola: .30, pega: .5 } };
  const CARRO = { m: 980, I: 1380, a: .95, b: 1.47, dg: .22, alto: .52, raio: .285, f: 1.05, R: .82, k: 1, tx: .335 }, GR = 9.81, MUDAS = [3.45, 1.95, 1.28, .95, .76], FINAL = 3.9;
  const BINARIO = [[0, 60], [900, 82], [2000, 106], [3200, 119], [4400, 114], [5500, 98], [6200, 72], [6600, 0]], binario = r => { for (let i = 1; i < BINARIO.length; i++) if (r < BINARIO[i][0]) { const [a, u] = BINARIO[i - 1], [b, v] = BINARIO[i]; return u + (v - u) * (r - a) / (b - a); } return 0; };
  function carro(x, z, h, o) { return Object.assign({ x, z, h, y: altura(x, z), vx: 0, vz: 0, r: 0, v: 0, vl: 0, vt: 0, vol: 0, delta: 0, ac: 0, tr: 0, mao: 0, ax: 0, mud: 1, rpm: 850, troca: 0, desliza: 0, piso: "alcatrao", dano: 0, bate: 0, bx: 0, bz: 0, rr: false, lancil: 0, lv: [0, 0, 0, 0] }, CARRO, o); }
  const RODAS = [[1.17, .69], [1.17, -.69], [-1.25, .68], [-1.25, -.68]];
  /* até onde as rodas viram: em baixo, tudo; depressa, só até onde os pneus ainda agarram (e um bocadinho mais, para se sentir a frente a fugir) */
  const viraMax = (v, mu) => Math.min(.54, Math.atan(2.42 * mu * GR * .96 / Math.max(v * v, 1)) + .10 + .04 * Math.min(1, 9 / Math.max(v, 1)));
  function passo(c, m, dt = DT) {
    const q = rua(c.x, c.z, 12, 5), cs = Math.cos(c.h), sn = Math.sin(c.h); c.bate = 0; c.lancil = 0; c.rua = q && q.fora < 4 ? q.r : null; c.noEixo = q;
    /* em que piso assenta cada eixo, e os lancis que as rodas sobem ou descem */
    let muF = 0, muT = 0, rola = 0, pega = 0; for (let i = 0; i < 4; i++) { const x = c.x + cs * RODAS[i][0] - sn * RODAS[i][1], z = c.z + sn * RODAS[i][0] + cs * RODAS[i][1], k = M.classe(x, z), n = M.niveis[k] || 0, s = M.pisos[k] || pisoEm(x, z, q), P = PISOS[s]; if (i < 2) { muF += P.mu / 2; pega += P.pega / 2; } else muT += P.mu / 2; rola += P.rola / 4; if (!i) c.piso = s; const d = n - c.lv[i]; if (Math.abs(d) > .05) c.lancil = Math.max(c.lancil, (d > 0 ? 1 : .55) * Math.abs(d) * Math.min(c.v, 14)); c.lv[i] = n; }
    const prende = c.vl; c.vol += lim(m.vol - c.vol, -(m.vol * c.vol < 0 || Math.abs(m.vol) < Math.abs(c.vol) ? 8 : 5.6) * dt, (m.vol * c.vol < 0 || Math.abs(m.vol) < Math.abs(c.vol) ? 8 : 5.6) * dt); c.ac += lim(m.ac - c.ac, -9 * dt, 6 * dt); c.tr += lim(m.tr - c.tr, -12 * dt, 9 * dt); c.mao += lim((m.mao ? 1 : 0) - c.mao, -7 * dt, 12 * dt);
    const f = .5 * dt, incl = (altura(c.x + cs * 1.6, c.z + sn * 1.6) - altura(c.x - cs * 1.6, c.z - sn * 1.6)) / 3.2, lado = (altura(c.x - sn, c.z + cs) - altura(c.x + sn, c.z - cs)) / 2, L = c.a + c.b;
    /* parado a travar, engata a marcha atrás; para voltar para a frente, acelera-se */
    if (prende < .6 && m.tr > .3 && m.ac < .2) c.rr = true; else if (m.ac > .2 && prende > -.8 || prende > 1.5) c.rr = false;
    /* caixa: sobe tarde quando se carrega a fundo, cedo quando se passeia */
    const wr = Math.abs(prende) / c.raio * FINAL * 9.549; if (c.troca > 0) c.troca -= dt; else if (!c.rr) { const r = wr * MUDAS[c.mud - 1]; if (r > 2500 + 3300 * c.ac && c.mud < 5 && prende > 3) { c.mud++; c.troca = .26; } else if (c.mud > 1 && wr * MUDAS[c.mud - 2] < 1500 + 2600 * c.ac * c.ac) { c.mud--; c.troca = .2; } }
    const rel = c.rr ? 3.2 : MUDAS[c.mud - 1], rot = Math.max(wr * rel, 850 + (c.rr ? c.tr : c.ac) * 1500 * (Math.abs(prende) < 4 ? 1 - Math.abs(prende) / 4 : 0)); c.rpm += (Math.min(rot, 6500) - c.rpm) * Math.min(1, 14 * dt);
    const gas = c.rr ? c.tr * lim((9 + prende) / 3, 0, 1) : c.ac, trava = c.rr ? c.ac : c.tr, forca = c.troca > .06 ? 0 : (gas > .02 ? binario(rot) * gas * c.k : 0) * rel * FINAL * .9 / c.raio, abranda = c.troca > .06 ? 0 : (1 - gas) * Math.min(26, 8 + rot * .004) * rel * FINAL / c.raio * Math.min(1, Math.abs(prende) / 2.5);
    let vx = c.vx, vz = c.vz, r = c.r, h = c.h, gx = c.x + cs * c.dg, gz = c.z + sn * c.dg, af = 0, at = 0, pat = 0;
    for (let n = 0; n < 2; n++) {
      const co = Math.cos(h), se = Math.sin(h); let vl = vx * co + vz * se, vt = -vx * se + vz * co; const av = Math.abs(vl), s = vl < 0 ? -1 : 1, lig = Math.min(1, av / .35), Nf = lim(c.m * (GR * c.b - c.ax * c.alto) / L, 900, 9000), Nt = lim(c.m * (GR * c.a + c.ax * c.alto) / L, 500, 9000);
      /* as rodas da frente seguem a mão; numa escorregadela, o próprio pneu puxa-as para onde o carro vai */
      const foge = vl > 3 ? Math.atan2(vt + c.a * r, vl) * lim((vl - 3) / 6, 0, 1) * .42 : 0, delta = lim(c.vol * viraMax(av, muF) + lim(foge, -.3, .3), -.62, .62), cd = Math.cos(delta), sd = Math.sin(delta); c.delta = delta;
      /* forças ao comprido: motor e travões à frente; atrás, só travões */
      const pf = muF * Nf, pt = muT * 1.13 * Nt; let Ff = c.rr ? -forca * .9 : forca; Ff -= s * abranda; const quer = Math.abs(Ff); if (quer > pf * pega) pat = Math.max(pat, quer / (pf * pega) - 1); Ff = lim(Ff, -pf * .9 * pega, pf * .9 * pega); const bt = trava * c.m * GR * .98; Ff -= s * Math.min(bt * .74, pf * .93) * lig; Ff = lim(Ff, -pf * .94, pf * .94); let Ft = -s * Math.min(bt * .26, pt * .42) * lig; Ft -= s * c.mao * pt * .86 * lig; Ft = lim(Ft, -pt * .93, pt * .93);
      /* pneus de lado: sobem até ao pico e depois perdem um pouco */
      const wl = vl * cd + (vt + c.a * r) * sd, wt = -vl * sd + (vt + c.a * r) * cd, aF = Math.atan2(-wt, Math.max(Math.abs(wl), 2.6)), tt = vt - c.b * r, aT = Math.atan2(-tt, Math.max(av, 2.6)); af = Math.abs(aF); at = Math.abs(aT);
      const sf = Math.sqrt(Math.max(.2, 1 - (Ff / pf) ** 2)), st = Math.sqrt(Math.max(.05, 1 - (Ft / pt) ** 2)) * (1 - .50 * c.mao), Yf = pf * sf * Math.sin(1.42 * Math.atan(8.4 * aF)), Yt = pt * st * Math.sin(1.38 * Math.atan(10.6 * aT));
      const res = c.m * GR * rola * lig * s + .43 * vl * av + (c.piso === "erva" ? 26 * vl : 0), Fx = Ff * cd - Yf * sd + Ft - res - c.m * GR * incl * .92, Fy = Yf * cd + Ff * sd + Yt - c.m * GR * lado * .75;
      let nl = vl + Fx / c.m * f, nt = vt + Fy / c.m * f; if (trava > .05 && nl * vl < 0 || c.mao > .2 && nl * vl < 0) nl = 0; r += (c.a * (Yf * cd + Ff * sd) - c.b * Yt) / c.I * f; r *= 1 - (.35 + (vl > 2 ? lim((Math.abs(Math.atan2(vt, vl)) - .16) * 9, 0, 4.5) * (1 - .7 * c.mao) : 0)) * f;
      c.ax += (lim((nl - vl) / f, -11, 7) - c.ax) * Math.min(1, 9 * f); vl = nl; vt = nt; vx = vl * co - vt * se; vz = vl * se + vt * co; h = giro(h + r * f); gx += vx * f; gz += vz * f; c.vl = vl; c.vt = vt;
    }
    /* parado e sem pés nos pedais: fica quieto, mesmo numa rampa */
    if (!m.ac && !m.tr && hip(vx, vz) < .3 && Math.abs(incl) < .3 || trava > .3 && hip(vx, vz) < .12 && !c.rr) { vx *= Math.max(0, 1 - 9 * dt); vz *= Math.max(0, 1 - 9 * dt); r *= Math.max(0, 1 - 9 * dt); }
    if (c.lancil > .25) { const k = 1 - Math.min(.05, c.lancil * .022); vx *= k; vz *= k; }
    c.h = h; c.r = lim(r, -3.4, 3.4); c.vx = vx; c.vz = vz; c.x = gx - Math.cos(h) * c.dg; c.z = gz - Math.sin(h) * c.dg; const pressa = lim((c.v - 1.5) / 4, 0, 1); c.patina = lim(pat, 0, 1.5); c.desliza = Math.max(lim((Math.max(af, at) - .155) / .30, 0, 1) * pressa, c.mao > .5 && c.v > 3 ? .55 : 0, c.tr > .92 && c.vl > 6 ? .25 : 0, lim(pat * .6, 0, .5) * (c.piso === "alcatrao" ? 1 : .4));
    paredes(c); c.v = hip(c.vx, c.vz); c.y += (altura(c.x, c.z) - c.y) * Math.min(1, 18 * dt); return c;
  }
  /* Uma pancada em (px, pz), empurrada por (nx, nz): o carro ressalta e roda como uma coisa com peso. o: o outro carro, se houver. */
  function choca(c, nx, nz, fundo, px, pz, mole = .16, o = null) {
    const parte = o ? o.m / (c.m + o.m) : 1, G = q => [px - q.x - Math.cos(q.h) * q.dg, pz - q.z - Math.sin(q.h) * q.dg]; c.x += nx * fundo * parte; c.z += nz * fundo * parte; if (o) { o.x -= nx * fundo * (1 - parte); o.z -= nz * fundo * (1 - parte); }
    const [ax, az] = G(c), [bx, bz] = o ? G(o) : [0, 0], vx = c.vx - c.r * az - (o ? o.vx - o.r * bz : 0), vz = c.vz + c.r * ax - (o ? o.vz + o.r * bx : 0), vn = vx * nx + vz * nz; if (vn >= 0) return 0;
    const da = ax * nz - az * nx, db = bx * nz - bz * nx, J = -(1 + mole) * vn / (1 / c.m + da * da / c.I + (o ? 1 / o.m + db * db / o.I : 0)), tx = -nz, tz = nx, vt = vx * tx + vz * tz, ea = ax * tz - az * tx, eb = bx * tz - bz * tx, Jt = lim(-vt / (1 / c.m + ea * ea / c.I + (o ? 1 / o.m + eb * eb / o.I : 0)), -.22 * J, .22 * J);
    c.vx += (nx * J + tx * Jt) / c.m; c.vz += (nz * J + tz * Jt) / c.m; c.r = lim(c.r + (da * J + ea * Jt) / c.I * .8, -3, 3); if (o) { o.vx -= (nx * J + tx * Jt) / o.m; o.vz -= (nz * J + tz * Jt) / o.m; o.r = lim(o.r - (db * J + eb * Jt) / o.I * .8, -3, 3); }
    if (-vn > c.bate) { c.bate = -vn; c.bx = px; c.bz = pz; } if (o && -vn > (o.bate || 0)) { o.bate = -vn; o.bx = px; o.bz = pz; } return -vn;
  }
  /* cada carro são três círculos: à frente, ao meio e atrás */
  const TRES = [1, -1, 0];
  function paredes(c) {
    const R = c.R; for (const b of TRES) {
      let x = c.x + Math.cos(c.h) * b * c.f, z = c.z + Math.sin(c.h) * b * c.f; const outra = () => { x = c.x + Math.cos(c.h) * b * c.f; z = c.z + Math.sin(c.h) * b * c.f; }, leva = (nx, nz, fundo, q) => { const f = choca(c, nx, nz, fundo, x - nx * R, z - nz * R); if (q === 3) c.limite = 1; else if (f > 2.5) c.dano += f; outra(); };
      M.gp.perto(x, z, R + .4, g => { const dx = g.x1 - g.x0, dz = g.z1 - g.z0, t = lim(((x - g.x0) * dx + (z - g.z0) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - g.x0 - dx * t, ez = z - g.z0 - dz * t, d = hip(ex, ez), D = R + g.g; if (d < D && d > 1e-6) leva(ex / d, ez / d, D - d, g.q); });
      M.ga.perto(x, z, R + 1.5, t => { const ex = x - t[0], ez = z - t[1], d = hip(ex, ez), D = R + t[2]; if (d < D && d > 1e-6) leva(ex / d, ez / d, D - d, 2); });
    }
  }
  /* Dois carros. Devolve a força da pancada. */
  function encontro(a, b) {
    if (hip(a.x - b.x, a.z - b.z) > 6) return 0; let forca = 0; const D = a.R + b.R;
    for (const i of TRES) for (const j of TRES) { const ex = a.x + Math.cos(a.h) * i * a.f - b.x - Math.cos(b.h) * j * b.f, ez = a.z + Math.sin(a.h) * i * a.f - b.z - Math.sin(b.h) * j * b.f, d = hip(ex, ez); if (d >= D || d < 1e-6) continue; const nx = ex / d, nz = ez / d; forca = Math.max(forca, choca(a, nx, nz, D - d, b.x + Math.cos(b.h) * j * b.f + nx * b.R, b.z + Math.sin(b.h) * j * b.f + nz * b.R, .12, b)); }
    if (forca > 2.5) a.dano = (a.dano || 0) + forca; return forca;
  }
  /* medidas dos carros da rua, pela ordem dos feitios: moderno, carrinha, familiar, furgão, jipe */
  const FEITIOS = [{ m: 1150, I: 1700, f: 1.06, R: .86, dg: .1 }, { m: 1280, I: 2100, f: 1.30, R: .87, dg: 0 }, { m: 1400, I: 2300, f: 1.30, R: .87, dg: 0 }, { m: 1450, I: 2400, f: 1.20, R: .89, dg: 0 }, { m: 1500, I: 2400, f: 1.16, R: .90, dg: 0 }];
  /* os carros parados: estão quietos até alguém lhes bater; depois escorregam e ficam onde pararem */
  const soltos = new Set();
  function parados(c, mexeu) { let f = 0; M.gc.perto(c.x, c.z, 5, p => { const g = encontro(c, p); if (g > 0 && (p.v = hip(p.vx, p.vz)) > .02) { if (!soltos.has(p)) { soltos.add(p); p.ix = p.x; p.iz = p.z; } f = Math.max(f, g); if (mexeu) mexeu(p, g); } }); return f; }
  function andaSoltos(dt, mexeu) { for (const p of soltos) { const v = p.v = hip(p.vx, p.vz), a = v > 0 ? Math.max(0, 1 - 6.5 * dt / v) : 0; p.vx *= a; p.vz *= a; p.r *= Math.max(0, 1 - 4 * dt); p.x += p.vx * dt; p.z += p.vz * dt; p.h = giro(p.h + p.r * dt); paredes(p); if (mexeu) mexeu(p, 0); if (v < .03 && Math.abs(p.r) < .02) { soltos.delete(p); p.vx = p.vz = p.r = p.v = 0; const l = M.gc.m.get(M.gc.chave(Math.floor(p.ix / CELA), Math.floor(p.iz / CELA))), i = l ? l.indexOf(p) : -1; if (i >= 0) { l.splice(i, 1); M.gc.poe(p.x, p.z, p.x, p.z, p); } } } }
  /* Há parede entre dois pontos? Devolve até onde se vê (0 a 1). */
  function vista(x, z, X, Z) { let m = 1; const dx = X - x, dz = Z - z; M.gp.perto((x + X) / 2, (z + Z) / 2, Math.max(Math.abs(dx), Math.abs(dz)) / 2 + .1, g => { if (g.q === 3) return; const ex = g.x1 - g.x0, ez = g.z1 - g.z0, q = dx * ez - dz * ex; if (!q) return; const t = ((g.x0 - x) * ez - (g.z0 - z) * ex) / q, u = ((g.x0 - x) * dz - (g.z0 - z) * dx) / q; if (t > 0 && t < m && u >= 0 && u <= 1) m = t; }); return m; }

  /* ---------- Trânsito ----------
     Cada carro segue pela sua faixa a olhar para um ponto uns metros à frente, trava para quem lá estiver, cede a passagem ao entrar numa rua maior e escolhe ao acaso nos cruzamentos.
     Só existem à volta de quem joga: aparecem longe, ou fora da vista, e desaparecem quando ficam para trás. */
  const ANDA = [14, 12.5, 9.5, 5.5], PF = 3, suave = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  /* o ponto de uma rua mais perto de (x, z): s ao longo, d para o lado (direita de quem vai do princípio para o fim) */
  function encosta(r, x, z) { let m = 1e9, s = 0, d = 0, tx = 1, tz = 0; for (let k = 0; k < r.n - 1; k++) { const x0 = r.P[k * 2], z0 = r.P[k * 2 + 1], dx = r.P[k * 2 + 2] - x0, dz = r.P[k * 2 + 3] - z0, l = hip(dx, dz) || 1, t = lim(((x - x0) * dx + (z - z0) * dz) / (l * l), 0, 1), ex = x - x0 - dx * t, ez = z - z0 - dz * t, q = ex * ex + ez * ez; if (q < m) { m = q; s = r.S[k] + l * t; tx = dx / l; tz = dz / l; d = -ex * tz + ez * tx; } } return { s, d, tx, tz }; }
  /* onde passa quem lá anda: pela direita, a fugir dos carros parados. Faz-se uma vez por rua, de três em três metros, para os dois sentidos. */
  function faixas(r) {
    if (r.faixa) return r.faixa; const n = Math.ceil(r.L / PF) + 1, base = r.so ? 0 : Math.min(r.l / 4, 1.8), F = r.faixa = { base, i: new Float32Array(n).fill(base), v: new Float32Array(n).fill(base) }, vistos = new Set(), o = {};
    for (let s = 0; s <= r.L; s += 5) { em(r, s, o); M.gc.perto(o.x, o.z, r.l / 2 + 3, p => { if (vistos.has(p)) return; vistos.add(p); const q = encosta(r, p.x, p.z); if (Math.abs(q.d) > r.l / 2 + 1.7 || q.s <= .01 || q.s >= r.L - .01) return; const a = p.h - Math.atan2(q.tz, q.tx), c = Math.abs(Math.cos(a)), e = Math.abs(Math.sin(a)), l = p.f + p.R, W = e * l + c * p.R, C = c * l + e * p.R;
      for (const [d, f] of [[1, F.i], [-1, F.v]]) { const D = q.d * d; if (D <= -.6 && !r.so) continue; const teto = D > -.6 ? D - W - 1.22 : D + W + 1.22; for (let k = Math.max(0, Math.floor((q.s - C - 9) / PF)); k < n && k * PF < q.s + C + 9; k++) { const t = suave((Math.abs(k * PF - q.s) - C - 1) / 8), v = teto + (base - teto) * t; if (D > -.6 ? v < f[k] : v > f[k]) f[k] = v; } } }); }
    /* e das paredes: há esquinas de casas mesmo à beira da faixa */
    for (let k = 0; k < n; k++) { em(r, Math.min(r.L, k * PF), o); const t = [9, 9]; M.gp.perto(o.x, o.z, r.l / 2 + 1.6, g => { if (g.q === 3) return; let u0 = (g.x0 - o.x) * o.tx + (g.z0 - o.z) * o.tz, u1 = (g.x1 - o.x) * o.tx + (g.z1 - o.z) * o.tz, w0 = (g.z0 - o.z) * o.tx - (g.x0 - o.x) * o.tz, w1 = (g.z1 - o.z) * o.tx - (g.x1 - o.x) * o.tz; if (u0 > u1) { [u0, u1] = [u1, u0]; [w0, w1] = [w1, w0]; } if (u1 < -2.4 || u0 > 2.4) return; const m = (w1 - w0) / (u1 - u0 || 1), a = u0 < -2.4 ? w0 + m * (-2.4 - u0) : w0, b = u1 > 2.4 ? w1 - m * (u1 - 2.4) : w1; if (a * b <= 0) return; const l = a > 0 ? 0 : 1; t[l] = Math.min(t[l], Math.min(Math.abs(a), Math.abs(b)) - g.g); });
      for (const [l, f] of [[0, F.i], [1, F.v]]) { const teto = Math.max(t[l] - 1.04, (r.so ? t[l] - t[1 - l] : 0) / 2); if (teto < base) for (let i = Math.max(0, k - 4); i < Math.min(n, k + 5); i++) { const v = teto + (base - teto) * suave((Math.abs(i - k) * PF - 2) / 9); if (v < f[i]) f[i] = v; } } }
    for (const f of [F.i, F.v]) for (let k = 0; k < n; k++) f[k] = lim(f[k], 1 - r.l / 2, Math.max(base, r.l / 2 - 1)); return F;
  }
  function faixa(r, d, s) { const F = faixas(r), f = d > 0 ? F.i : F.v, k = lim(s / PF, 0, f.length - 1.001), i = Math.floor(k); return f[i] + (f[i + 1] - f[i]) * (k - i) || 0; }
  function transito(n, semente) {
    const R = acaso(semente || 7), L = [], p = {}, q = {}; let espera = 0;
    const saidas = (no, veio) => M.nos[no].s.filter(e => e.r !== veio && e.r.c < 3 && !(e.r.so && e.d < 0));
    function nasce(j, primeiro) {
      for (let k = 0; k < 24; k++) {
        const a = R() * PI2, d = primeiro ? 40 + R() * 240 : 130 + R() * 170, m = rua(j.x + Math.cos(a) * d, j.z + Math.sin(a) * d, 25, 2); if (!m || m.r.L < 25 || m.r.rot || !dentro(M.jogo, j.x + Math.cos(a) * d, j.z + Math.sin(a) * d)) continue; const dir = m.r.so || R() < .5 ? 1 : -1; em(m.r, m.s, p); const D = hip(p.x - j.x, p.z - j.z); if (D < (primeiro ? 35 : 110) || L.some(t => hip(t.x - p.x, t.z - p.z) < 18)) continue; if (!primeiro && D < 190 && ((p.x - j.x) * Math.cos(j.h) + (p.z - j.z) * Math.sin(j.h)) > 0 && vista(j.x, j.z, p.x, p.z) >= 1) continue;
        const o = faixa(m.r, dir, m.s), u = R(), f = u < .38 ? 0 : u < .58 ? 1 : u < .72 ? 2 : u < .84 ? 3 : 4, t = carro(p.x - p.tz * dir * o, p.z + p.tx * dir * o, Math.atan2(p.tz * dir, p.tx * dir)); Object.assign(t, FEITIOS[f], { q: f, dir, s: m.s, cor: Math.floor(R() * 97), genio: .85 + R() * .3, parado: 0, preso: 0, cede: 0, pisca: 0, via: m.r, seg: null, rota: [] }); t.v = ANDA[m.r.c] * .6; t.vx = Math.cos(t.h) * t.v; t.vz = Math.sin(t.h) * t.v; escolhe(t); L.push(t); return;
      }
    }
    /* o caminho a seguir: ruas escolhidas ao acaso, até haver quarenta metros à vista */
    function escolhe(t) {
      if (!t.rota) t.rota = []; let l = 0, u = { r: t.via, d: t.dir }; for (const e of t.rota) { l += e.r.L; u = e; } while (l < 40) { const s = saidas(u.d > 0 ? u.r.b : u.r.a, u.r), e = s[Math.floor(R() * s.length)]; if (!e) break; t.rota.push(e); l += e.r.L; u = e; }
      t.seg = t.rota[0] || null; t.cede = 0; t.pisca = 0; if (t.seg && !t.via.rot) { em(t.via, t.dir > 0 ? t.via.L : 0, p); adiante(t, (t.dir > 0 ? t.via.L - t.s : t.s) + 7, q); const a = giro(Math.atan2(q.dz, q.dx) - Math.atan2(p.tz * t.dir, p.tx * t.dir)); t.pisca = Math.abs(a) > .5 ? Math.sign(a) : 0; }
    }
    /* o ponto do eixo d metros à frente, a contar com as ruas a seguir */
    function adiante(t, d, o) { let r = t.via, dir = t.dir, falta = d - (dir > 0 ? r.L - t.s : t.s), s = t.s + dir * d; for (const e of t.rota) { if (falta <= 0) break; r = e.r; dir = e.d; s = dir > 0 ? falta : r.L - falta; falta -= r.L; } s = lim(s, 0, r.L); em(r, s, o); o.dx = o.tx * dir; o.dz = o.tz * dir; o.r = r; o.d = dir; o.s = s; return o; }
    function mira(t, d, o) { adiante(t, d, o); const f = faixa(o.r, o.d, o.s); o.x -= o.dz * f; o.z += o.dx * f; return o; }
    return {
      L, acaso: R, enche(j, k = n) { while (L.length < k) { const a = L.length; nasce(j, true); if (L.length === a) break; } },
      anda(dt, j, outros) {
        espera -= dt; if (espera <= 0 && L.length < n) { espera = .5; nasce(j, false); }
        for (let i = L.length - 1; i >= 0; i--) {
          const t = L[i], D = hip(t.x - j.x, t.z - j.z); if (D > 340 || t.parado > 14 && D > 60) { L.splice(i, 1); continue; }
          if (t.parado > 0) { /* levou uma pancada: escorrega, para e fica com os quatro piscas */ t.parado += dt; const a = Math.max(0, 1 - 1.9 * dt); t.vx *= a; t.vz *= a; t.r = (t.r || 0) * Math.max(0, 1 - 2.5 * dt); t.h = giro(t.h + t.r * dt); t.x += t.vx * dt; t.z += t.vz * dt; t.bate = 0; paredes(t); t.v = hip(t.vx, t.vz); t.y = altura(t.x, t.z); t.trava = true; if (t.parado > 7 && t.v < .3 && t.leve) { const m = rua(t.x, t.z, 14, 2); if (m && m.r === t.via) { t.parado = 0; t.s = m.s; t.r = 0; } } continue; }
          const c = Math.cos(t.h), s = Math.sin(t.h), v = t.v;
          /* acerta o que já andou pelo sítio onde está mesmo, para não se perder nas curvas */
          if (v > .5 && (t.conta = (t.conta || 0) + 1) % 5 === 0) { let m = 1e9, k = 0; for (let i = -2; i <= 2; i++) { mira(t, i * 1.4, p); const d = (p.x - t.x) ** 2 + (p.z - t.z) ** 2 + i * i * .02; if (d < m) { m = d; k = i; } } if (k) t.s += t.dir * k * .7; }
          mira(t, 2.8 + v * .42, p); mira(t, 6 + v * 1.7, q); const vira = Math.abs(giro(Math.atan2(q.dz, q.dx) - t.h)); let alvo = ANDA[t.via.c] * t.genio / (1 + vira * 1.7); const falta = t.dir > 0 ? t.via.L - t.s : t.s; if (!t.seg && falta < 12) alvo = Math.min(alvo, 2.5);
          /* ao entrar numa rua maior, ou numa rotunda, abranda e deixa passar quem lá vem */
          if (t.seg && falta < 5 + v * 1.4 && (t.seg.r.c < t.via.c || t.seg.r.rot && !t.via.rot)) { alvo = Math.min(alvo, 3.4); if (falta < 9 && falta > 1.2 && t.cede < 7) { const no = M.nos[t.dir > 0 ? t.via.b : t.via.a]; let vem = false; const olha = o => { if (vem || o === t || o.v < 1.5) return; const dx = no.x - o.x, dz = no.z - o.z, l = hip(dx, dz); if (l < 7 + o.v * 2 && dx * o.vx + dz * o.vz > .5 * l * o.v && hip(o.x - t.x, o.z - t.z) > 4 && !(o.via === t.via && o.dir === t.dir)) vem = true; }; for (const o of L) olha(o); for (const o of outros) olha(o); if (vem) { alvo = Math.min(alvo, Math.max(0, (falta - 3.4) * .8)); t.cede += dt; } } }
          /* quem vai à frente; e quem vem de frente numa rua estreita */
          let livre = 99, chega = 0, quem = null; const olha = o => { if (o === t || o === t.passa) return; const dx = o.x - t.x, dz = o.z - t.z, f = dx * c + dz * s, l = -dx * s + dz * c; if (f <= 0 || f > 9 + v * 1.8) return; const frente = Math.cos(o.h - t.h) < -.3 && o.v >= 2; if (frente) { if (Math.abs(l) < 2.05 && f < 6 + v * 1.8) { chega = Math.max(chega, 2.05 + l); alvo = Math.min(alvo, 5); } } else if (Math.abs(l) < t.R + o.R + .05) { const g = f - t.f - t.R - o.f - o.R - .6; if (g < livre) { livre = g; quem = o; } } else if (Math.abs(l) < 4 && f < 8 && Math.cos(o.h - t.h) > -.4 && !(t.via.rot && o.via && !o.via.rot) && f > -(dx * Math.cos(o.h) + dz * Math.sin(o.h))) /* juntam-se de lado: passa quem vai mais à frente */ livre = Math.min(livre, hip(dx, dz) - t.f - t.R - 1.9); }; if (t.teima > 0) t.teima -= dt; else for (const o of L) olha(o); for (const o of outros) olha(o); if (livre < 90) alvo = Math.min(alvo, Math.max(0, livre * .7));
          t.preso = v < .4 && livre < 3 ? t.preso + dt : 0;
          if (t.preso > 2.5 && quem) { if (quem.via === undefined || quem.parado > 0) { /* está ali alguém parado: contorna-o, se não vier ninguém de frente */ if (!L.some(o => { const dx = o.x - t.x, dz = o.z - t.z, f = dx * c + dz * s; return o !== t && f > 0 && f < 45 && Math.abs(-dx * s + dz * c) < 6 && Math.cos(o.h - t.h) < -.3; })) { t.passa = quem; t.lado = 7; } } else if (Math.cos(quem.h - t.h) < .5 && !(t.teima > 0)) t.teima = 2.5; /* ninguém cede: alguém tem de passar */ }
          if (t.passa) { const o = t.passa, f = (o.x - t.x) * p.dx + (o.z - t.z) * p.dz, m = f > 1.5 ? 0 : 4.5; t.lado -= dt; if (f < -o.f - 2.5 || t.lado <= 0) t.passa = null; else { p.x = o.x + p.dz * 2.6 + p.dx * m; p.z = o.z - p.dx * 2.6 + p.dz * m; alvo = Math.min(alvo, 3.4); } }
          if (t.preso > 9 && D > 45) { L.splice(i, 1); continue; } if (t.preso > 2.5 && t.preso - dt <= 2.5) t.buzina = true;
          t.chega = (t.chega || 0) + (Math.min(chega * .6, .8) - (t.chega || 0)) * Math.min(1, 2.5 * dt); if (t.chega > .02) { p.x -= p.dz * t.chega; p.z += p.dx * t.chega; }
          const a = lim(alvo - v, -8.5 * dt, 2.6 * dt); t.trava = a < -1.2 * dt || alvo < .5; t.v = v + a; const e = giro(Math.atan2(p.z - t.z, p.x - t.x) - t.h), g = lim(e * 3.4, -2.2, 2.2) * Math.min(1, t.v / 2.5); t.h = giro(t.h + g * dt); t.vol = lim(e * 1.6, -1, 1); t.vx = Math.cos(t.h) * t.v; t.vz = Math.sin(t.h) * t.v; t.x += t.vx * dt; t.z += t.vz * dt; t.y = altura(t.x, t.z);
          em(t.via, t.s, q); t.s += t.dir * Math.max(.4 * t.v, (t.vx * q.tx + t.vz * q.tz) * t.dir) * dt; if (t.dir > 0 ? t.s >= t.via.L : t.s <= 0) { if (!t.seg) { /* beco: dá a volta */ if (D > 60 || t.via.so) { L.splice(i, 1); continue; } t.dir = -t.dir; t.s = lim(t.s, .1, t.via.L - .1); } else { const x = t.dir > 0 ? t.s - t.via.L : -t.s; t.via = t.seg.r; t.dir = t.seg.d; t.s = t.dir > 0 ? x : t.via.L - x; t.rota.shift(); } escolhe(t); }
          if (!dentro(M.jogo, t.x, t.z)) L.splice(i, 1);
        }
        /* pancadas com quem joga e com quem persegue */
        for (const t of L) for (const o of outros) { if (o.q !== undefined && !o.pensa) continue; const f = encontro(o, t); if (f > 1.2) { t.leve = f < 5; t.parado = t.parado > 0 ? Math.min(t.parado, 1) || .01 : .01; } }
      }
    };
  }

  /* ---------- Quem anda a pé ----------
     Vão pelos passeios, param à conversa, e fogem de um carro que lhes vá para cima: ninguém é atropelado nesta terra. */
  const CORPOS = ["velho", "velha", "moca", "homem", "mulher", "rapaz"], PASSO = { velho: .82, velha: .78, moca: 1.32, homem: 1.28, mulher: 1.25, rapaz: 1.38 };
  function gente(n, semente) {
    const R = acaso(semente || 5), L = [], p = {}; let espera = 0;
    /* encostado a uma parede? */
    function junto(x, z) { let m = false; M.gp.perto(x, z, .7, g => { if (m || g.q === 3) return; const dx = g.x1 - g.x0, dz = g.z1 - g.z0, t = lim(((x - g.x0) * dx + (z - g.z0) * dz) / (dx * dx + dz * dz || 1), 0, 1), D = .3 + g.g; if ((x - g.x0 - dx * t) ** 2 + (z - g.z0 - dz * t) ** 2 < D * D) m = true; }); return m; }
    /* o passeio ao lado de uma rua, se lá houver */
    function sitio(r, s, lado, antes) { em(r, s, p); for (const f of antes ? [antes, .75, 1.15, 1.6] : [.75, 1.15, 1.6]) { const d = r.l / 2 + f, x = p.x - p.tz * d * lado, z = p.z + p.tx * d * lado; if (M.passeio[M.classe(x, z)] && !junto(x, z)) return { x, z, f }; } return null; }
    const livre = (x, z) => { let b = true; M.ga.perto(x, z, 1.2, t => { if (hip(x - t[0], z - t[1]) < t[2] + .32) b = false; }); return b; }, roupa = () => { const c = [[.95, .93, .9], [.32, .36, .46], [.7, .3, .28], [.45, .55, .42], [.8, .72, .55], [.25, .25, .28], [.55, .62, .78]][Math.floor(R() * 7)]; return c.map(v => v * (.8 + .4 * R())); };
    function nasce(j, primeiro) { for (let k = 0; k < 14; k++) { const a = R() * PI2, d = (primeiro ? 14 : 55) + R() * 75, m = rua(j.x + Math.cos(a) * d, j.z + Math.sin(a) * d, 14, 3); if (!m || m.r.L < 14) continue; const lado = R() < .5 ? 1 : -1, q = sitio(m.r, m.s, lado); if (!q || !livre(q.x, q.z) || L.some(o => hip(o.x - q.x, o.z - q.z) < 3)) continue; const D = hip(q.x - j.x, q.z - j.z); if (!primeiro && D < 100 && (q.x - j.x) * Math.cos(j.h) + (q.z - j.z) * Math.sin(j.h) > -4 && vista(j.x, j.z, q.x, q.z) >= 1) continue;
      const corpo = CORPOS[Math.floor(R() * CORPOS.length)], para = R() < .22, dir = R() < .5 ? 1 : -1; L.push({ n: corpo, x: q.x, z: q.z, y: 0, h: para ? Math.atan2(p.z - q.z, p.x - q.x) + (R() - .5) * 2 : Math.atan2(p.tz * dir, p.tx * dir), gesto: para ? Math.floor(R() * 4) : "anda", f: R(), via: m.r, s: m.s, lado, dir, off: q.f, v: PASSO[corpo] * (.9 + .2 * R()), t1: roupa(), t2: roupa(), e: .96 + .08 * R(), foge: 0, fx: 0, fz: 0, vira: 0 }); return true; } return false; }
    return {
      L, enche(j, k = n) { for (let i = 0; i < k * 2 && L.length < k; i++) nasce(j, true); },
      anda(dt, j, carros) {
        espera -= dt; if (espera <= 0 && L.length < n) { espera = .35; nasce(j, false); }
        for (let i = L.length - 1; i >= 0; i--) {
          const g = L[i]; if (hip(g.x - j.x, g.z - j.z) > 150) { L.splice(i, 1); continue; } let vx = 0, vz = 0;
          for (const c of carros) { const dx = g.x - c.x, dz = g.z - c.z, v = c.v; if (v < 1.2 || dx * dx + dz * dz > 900) continue; const ux = c.vx / v, uz = c.vz / v, f = dx * ux + dz * uz, l = -dx * uz + dz * ux; if (f > -2.4 && f < 3 + v * 1.15 && Math.abs(l) < 1.75) { const s = l >= 0 ? 1 : -1; g.foge = .55; g.fx = -uz * s; g.fz = ux * s; } }
          if (g.foge > 0) { g.foge -= dt; vx = g.fx * 4.2; vz = g.fz * 4.2; g.susto = 1; }
          else if (g.gesto === "anda") { const s = g.s + g.dir * g.v * dt, q = s > .4 && s < g.via.L - .4 ? sitio(g.via, s, g.lado, g.off) : null; if (!q || !livre(q.x + p.tx * g.dir * .5, q.z + p.tz * g.dir * .5) && g.vira <= 0) { g.dir = -g.dir; g.vira = 2; } else { g.s = s; g.off = q.f; const ex = q.x - g.x, ez = q.z - g.z, l = hip(ex, ez), m = Math.min(l, g.v * 1.6 * dt) / (l || 1) / dt; vx = ex * m; vz = ez * m; } if (g.vira > 0) g.vira -= dt; }
          const v = hip(vx, vz); if (v > .05) { g.x += vx * dt; g.z += vz * dt; const h = Math.atan2(vz, vx); g.h = giro(g.h + lim(giro(h - g.h), -7 * dt, 7 * dt)); }
          /* nunca debaixo de um carro */
          for (const c of carros) for (const b of TRES) { const ex = g.x - c.x - Math.cos(c.h) * b * c.f, ez = g.z - c.z - Math.sin(c.h) * b * c.f, d = hip(ex, ez), D = c.R + .3; if (d < D && d > 1e-6) { g.x += ex / d * (D - d); g.z += ez / d * (D - d); } }
          g.corre = g.foge > 0; g.f = (g.f + (g.gesto === "anda" || g.corre ? v / (g.corre ? 1.9 : 1.32 * g.e) : .16) * dt) % 1; g.y = altura(g.x, g.z) + nivel(g.x, g.z);
        }
      }
    };
  }

  /* ---------- Quem persegue ----------
     Conduz um carro igual ao de quem joga, com os mesmos comandos. Vai pelo rasto: por onde o outro passou, passa ele também, sem ir às paredes nem às
     árvores, e um pouco mais depressa do que o outro passou lá, até lhe chegar ao pé. Quem vira numa rua sem ser visto baralha-o; e com o tempo ele cansa-se. */
  function perseguidor(x, z, h, o) {
    const c = carro(x, z, h, Object.assign({ k: 1.5, f: 1.30, R: .87, q: 2 }, o)); let rasto = null, S = null, k = 0, preso = 0, foge = 0, fora = 0, rua0 = null, raiva = 0;
    c.t = 0; c.voltas = 0; c.espera = 1.3; /* acende os faróis e só depois arranca */
    /* rasto: [x, z, a que velocidade lá se passou]; S: o caminho até cada ponto */
    const mete = (X, Z, v) => { const n = rasto.length, u = rasto[n - 1], d = u ? hip(X - u[0], Z - u[1]) : 0; if (u && d < 1.5) return; const m = u ? Math.ceil(d / 4) : 1; for (let i = 1; i <= m; i++) { S.push(S.length ? S[S.length - 1] + d / m : 0); rasto.push(u ? [u[0] + (X - u[0]) * i / m, u[1] + (Z - u[1]) * i / m, v] : [X, Z, v]); } };
    const refaz = j => { const q = caminho(c.x, c.z, j.x, j.z), v = Math.max(9, j.v); rasto = []; S = []; k = 0; mete(c.x, c.z, v); if (q) for (const p of q.P) mete(p[0], p[1], v); mete(j.x, j.z, v); };
    c.pensa = (j, dt) => {
      if (!rasto) refaz(j); else mete(j.x, j.z, j.v); if (c.espera > 0) { c.espera -= dt; c.ve = true; return { vol: 0, ac: 0, tr: 1, mao: true }; }
      c.t += dt; const D = hip(j.x - c.x, j.z - c.z), ve = D < 60 && vista(c.x, c.z, j.x, j.z) >= 1, n = rasto.length; c.ve = ve; if (j.rua && j.rua !== rua0) { if (rua0 && !ve) c.voltas++; rua0 = j.rua; }
      const cansa = Math.min(1, lim((c.t - 16) / 42, 0, .9) + Math.min(.5, c.voltas * .1)), olha = 3.6 + c.v * .34; while (k < n - 1 && hip(rasto[k][0] - c.x, rasto[k][1] - c.z) < olha) k++;
      let X = rasto[k][0], Z = rasto[k][1], v; const d = hip(X - c.x, Z - c.z); fora = d > olha + 9 ? fora + dt : 0; if (fora > 1.2) { refaz(j); fora = 0; }
      raiva = ve && D < 16 ? raiva + dt : Math.max(0, raiva - dt * .5); if (raiva > 9) raiva = 0; const ataca = ve && D < 13 && raiva < 2.6;
      if (ataca) { const t = Math.min(.7, D / 26); X = j.x + j.vx * t; Z = j.z + j.vz * t; v = Math.max(5, j.v + 2.5 - 3.5 * cansa); }
      else {
        /* não mais do que as curvas que aí vêm deixam, a travar a tempo */
        const terra = c.piso === "terra" || c.piso === "erva", g = terra ? 4.6 : 7.4, tr = terra ? 6 : 9.5, s0 = S[k] - d; v = 34; for (let i = k; i < n - 2 && S[i] - s0 < 12 + c.v * 2.2; i++) { let a = i + 1, b = i; while (a < n - 1 && S[a] - S[i] < 5) a++; while (b > 0 && S[i] - S[b] < 5) b--; if (b === i) continue; const w = Math.abs(giro(Math.atan2(rasto[a][1] - rasto[i][1], rasto[a][0] - rasto[i][0]) - Math.atan2(rasto[i][1] - rasto[b][1], rasto[i][0] - rasto[b][0]))) / Math.max(4, (S[a] - S[b]) / 2); v = Math.min(v, Math.sqrt(g / Math.max(w, .004) + tr * Math.max(0, S[i] - s0 - 4))); }
        v = Math.max(D < 20 ? 3 : 6, Math.min(v, Math.max(D < 20 ? 3 : 8, rasto[k][2]) * (.86 + .72 * lim((D - 9) / 50, 0, 1)) * (1 - .5 * cansa)));
      }
      const e = giro(Math.atan2(Z - c.z, X - c.x) - c.h); preso = c.v < 1.2 ? preso + dt : 0; if (preso > .9) { foge = .9; preso = 0; } if (foge > 0) { foge -= dt; if (foge <= 0) refaz(j); return { vol: -Math.sign(e || 1), ac: 0, tr: 1, mao: false }; }
      v = Math.min(v, 34 / (1 + 1.7 * Math.abs(e))); c.k = D > 60 ? 2 : 1.6; /* vira o que a curva pede àquela velocidade: a roda precisa de tanto mais volta quanto mais depressa se vai */ const pede = 2 * Math.sin(lim(e, -1.5, 1.5)) / Math.max(4, hip(X - c.x, Z - c.z)) * Math.max(5, c.v * c.v / (c.piso === "terra" || c.piso === "erva" ? 5.6 : 9)); return { vol: lim(pede, -1, 1), ac: c.v < v ? 1 : 0, tr: c.v > v + 1 ? lim((c.v - v) / 4, 0, 1) : 0, mao: Math.abs(e) > 1.1 && c.v > 9 };
    };
    return c;
  }

  /* ---------- Missões ----------
     Uma missão é uma lista de passos. fala: mostra uma conversa e espera que ela acabe. vai: chegar a um sítio e parar (tempo: segundos para lá
     chegar; frágil: quanto a carga aguenta). foge: despistar quem persegue. O ecrã trata do que se vê; aqui decide-se o que acontece. */
  function missao(def) { return { def, i: -1, t: 0, falta: 0, dano0: 0, estado: "corre", perdeu: "", longe: 0, apanhado: 0, passo: null, novo: false }; }
  function segue(m, c) { m.i++; m.passo = m.def.passos[m.i] || null; m.t = 0; m.longe = m.apanhado = 0; m.novo = true; if (!m.passo) { m.estado = "feita"; return; } if (m.passo.fragil) m.dano0 = c.dano; if (m.passo.tempo) m.falta = m.passo.tempo; }
  const carga = (m, c) => { let f = 0; for (let i = m.i; i >= 0; i--) if (m.def.passos[i].fragil) { f = m.def.passos[i].fragil; break; } else if (m.def.passos[i].inteira === false) break; return f ? lim(1 - (c.dano - m.dano0) / f, 0, 1) : null; };
  function andaMissao(m, c, dt, mau) {
    const p = m.passo; if (!p || m.estado !== "corre" || p.t === "fala") return; m.t += dt; const q = carga(m, c); if (q === 0) { m.estado = "falhou"; m.perdeu = "A caixa partiu-se."; return; }
    if (p.tempo) { m.falta -= dt; if (m.falta <= 0) { m.falta = 0; m.estado = "falhou"; m.perdeu = "Chegaste tarde demais."; return; } }
    if (p.t === "vai") { if (hip(c.x - p.x, c.z - p.z) < (p.raio || 7) && c.v < 2.2) segue(m, c); }
    else if (p.t === "foge" && mau) { const D = hip(c.x - mau.x, c.z - mau.z); m.longe = D > 150 || D > 75 && !mau.ve ? m.longe + dt : Math.max(0, m.longe - dt * 2); /* apanhado: encostado e quase parado, durante um bocado */ m.apanhado = D < 7 && c.v < 2.5 ? m.apanhado + dt : Math.max(0, m.apanhado - dt); if (m.longe >= (p.segundos || 6)) segue(m, c); else if (m.apanhado >= 4.2) { m.estado = "falhou"; m.perdeu = "Apanharam-te."; } }
  }
  /* Um biscate: levar uma encomenda a uma rua ao acaso, com tempo à justa. */
  function biscate(c, R) { const l = M.ruas.filter(r => r.c < 3 && r.nome && r.L > 30 && M.contam.includes(r.nome)), p = {}; for (let k = 0; k < 60; k++) { const r = l[Math.floor(R() * l.length)], s = r.L * (.25 + .5 * R()); em(r, s, p); if (!dentro(M.limite, p.x, p.z)) continue; const q = caminho(c.x, c.z, p.x, p.z, true); if (!q || q.L < 500) continue; const o = Math.min(r.l / 4, 1.6), tempo = Math.round((22 + q.L / 11.5) / 5) * 5; return { id: "biscate", nome: "Biscate", paga: Math.round((40 + q.L * .085) / 5) * 5, passos: [{ t: "vai", x: p.x - p.tz * o, z: p.z + p.tx * o, sitio: r.nome, txt: "Leva a encomenda", tempo, fragil: 70 }] }; } return null; }

  /* ---------- Um condutor de confiança, para os testes e para medir as missões ---------- */
  function piloto(c, rota, est, arte = 1) { est.k = est.k || 0; const olha = 5 + c.v * .5; while (est.k < rota.length - 1 && hip(rota[est.k][0] - c.x, rota[est.k][1] - c.z) < olha) est.k++; const a = rota[Math.max(0, est.k - 1)], b = rota[est.k], fim = rota[rota.length - 1], D = hip(fim[0] - c.x, fim[1] - c.z); let X = b[0], Z = b[1]; { const dx = X - a[0], dz = Z - a[1], l = hip(dx, dz) || 1; let t = l; while (t > 0 && hip(a[0] + dx * t / l - c.x, a[1] + dz * t / l - c.z) > olha) t -= .5; if (t > 0) { X = a[0] + dx * t / l; Z = a[1] + dz * t / l; } } const e = giro(Math.atan2(Z - c.z, X - c.x) - c.h); let v = 17 * arte / (1 + 2 * Math.abs(e)); for (let k = est.k, l = 0; k < rota.length - 2 && l < 35; k++) { const u = Math.atan2(rota[k + 1][1] - rota[k][1], rota[k + 1][0] - rota[k][0]), w = Math.atan2(rota[k + 2][1] - rota[k + 1][1], rota[k + 2][0] - rota[k + 1][0]); l += hip(rota[k + 1][0] - rota[k][0], rota[k + 1][1] - rota[k][1]); v = Math.min(v, 5 + 12 * arte / (1 + 2.5 * Math.abs(giro(w - u))) + l * .15); } if (D < 30) v = Math.min(v, D < 4 ? 0 : D * .5); est.preso = c.v < .5 && D > 7 ? (est.preso || 0) + DT : 0; if (est.preso > 1.5) est.re = 1.2; if (est.re > 0) { est.re -= DT; est.preso = 0; return { vol: -Math.sign(e || 1), ac: 0, tr: 1, mao: false }; } return { vol: lim(e * 2, -1, 1), ac: c.v < v ? 1 : 0, tr: c.v > v + 1 ? lim((c.v - v) / 4, .3, 1) : 0, mao: false }; }

  LG.divida = { DT, mapa, altura, nivel, NIVEL, em, rua, encosta, caminho, dentro, carro, passo, encontro, parados, andaSoltos, soltos, vista, faixa, transito, gente, perseguidor, missao, segue, andaMissao, carga, biscate, piloto, acaso, giro };
})(globalThis);
