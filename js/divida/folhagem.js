/* Dívida — as plantas em números: espécies, copas feitas de cartões com ramos verdadeiros, e sebes. Não toca na placa gráfica, para poder correr no obreiro. */
import { Malha, MAT, acaso, geometria } from "./malha.js";

export const FOLHAS = ["largo0", "largo1", "largo2", "grande0", "grande1", "grande2", "miudo0", "miudo1", "denso0", "denso1", "pinheiro0", "pinheiro1", "cipreste0", "erva", "rede", "casca"];
const F = Object.fromEntries(FOLHAS.map((n, i) => [n, i]));
/* alt e raio: tamanho do molde (as repetições mudam-no); tronco: onde começa a copa; cartões: quantos de perto; cor: linear */
export const ESPECIES = {
  ameixeira: { alt: 5, raio: 2.5, copa: 1.55, grosso: .11, camadas: [F.largo0, F.largo1, F.largo2], cor: [.066, .029, .035], n: 500, tam: .78, forma: "bola", ramos: 6 },
  folhosa: { alt: 7, raio: 2.8, copa: 2.1, grosso: .13, camadas: [F.largo0, F.largo1, F.miudo0, F.largo2], cor: [.060, .084, .024], n: 580, tam: .9, forma: "ovo", ramos: 7 },
  copada: { alt: 9, raio: 4.6, copa: 2.6, grosso: .24, camadas: [F.largo0, F.largo1, F.largo2, F.miudo0], cor: [.046, .069, .020], n: 860, tam: 1.18, forma: "bola", ramos: 9 },
  gigante: { alt: 15, raio: 9.2, copa: 3.2, grosso: .55, camadas: [F.largo0, F.miudo0, F.largo1, F.largo2], cor: [.031, .050, .017], n: 1600, tam: 1.66, forma: "bola", ramos: 12 },
  mimosa: { alt: 9, raio: 3.6, copa: 2.4, grosso: .17, camadas: [F.grande0, F.grande1, F.grande2], cor: [.066, .087, .044], n: 560, tam: 1.38, forma: "ovo", ramos: 8 },
  fruta: { alt: 3.6, raio: 1.8, copa: 1.0, grosso: .09, camadas: [F.largo2, F.denso0, F.largo1], cor: [.044, .070, .018], n: 330, tam: .68, forma: "bola", ramos: 5 },
  oliveira: { alt: 4.4, raio: 2.1, copa: 1.3, grosso: .17, camadas: [F.miudo1, F.largo0, F.miudo0], cor: [.088, .100, .062], n: 330, tam: .78, forma: "bola", ramos: 6 },
  pinheiro: { alt: 14, raio: 3.6, copa: 7.2, grosso: .20, camadas: [F.pinheiro0, F.pinheiro1], cor: [.040, .058, .024], n: 500, tam: 1.32, forma: "sombrinha", ramos: 10 },
  eucalipto: { alt: 19, raio: 3.3, copa: 8.2, grosso: .22, camadas: [F.miudo1, F.miudo0], cor: [.066, .084, .050], n: 600, tam: 1.42, forma: "ovo", ramos: 11 },
  cipreste: { alt: 7.5, raio: .85, copa: .25, grosso: .10, camadas: [F.cipreste0], cor: [.034, .058, .022], n: 323, tam: 0.76, forma: "coluna", ramos: 0 },
  arbusto: { alt: 1.6, raio: 1.05, copa: .05, grosso: .03, camadas: [F.denso0, F.denso1, F.largo2], cor: [.046, .070, .023], n: 150, tam: .56, forma: "bola", ramos: 0 }
};
const lim = (v, a, b) => v < a ? a : v > b ? b : v;

/* Largura da copa a cada altura (0 = base da copa, 1 = topo), em parte do raio. */
const PERFIL = { bola: t => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * .98 + .02, ovo: t => Math.sin(Math.PI * Math.min(1, t * .82 + .13)) ** .8, coluna: t => Math.min(1, t * 9 + .35) * (1 - t ** 2.6) + .04, sombrinha: t => Math.sin(Math.PI * lim(t * .75 + .2, 0, 1)) ** .6 };
/* Cartões: guardam posição, normal da copa (para a luz correr macia), canto da fotografia, cor e luz ambiente, camada e balanço. */
export class Folhagem {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.i = []; this.nv = 0; }
  cartao(c, N, tam, gira, camada, cor, ao, vento, centro, mole, uv = [0, 0, 1, 1], alt = tam) {
    const l = Math.hypot(...N) || 1, w = N.map(v => v / l), a = Math.abs(w[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; let e = [a[1] * w[2] - a[2] * w[1], a[2] * w[0] - a[0] * w[2], a[0] * w[1] - a[1] * w[0]]; const k = Math.hypot(...e); e = e.map(v => v / k); const f = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]], cg = Math.cos(gira), sg = Math.sin(gira), o = this.nv;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = (x * cg - y * sg) * tam / 2, Y = (x * sg + y * cg) * alt / 2, P = [c[0] + e[0] * X + f[0] * Y, c[1] + e[1] * X + f[1] * Y, c[2] + e[2] * X + f[2] * Y]; this.p.push(...P); let n = centro ? [P[0] - centro[0], (P[1] - centro[1]) * 1.15 + .25, P[2] - centro[2]] : w; const q = Math.hypot(...n) || 1; n = n.map((v, i) => v / q * mole + w[i] * (1 - mole)); const r = Math.hypot(...n) || 1; this.n.push(n[0] / r * 127, n[1] / r * 127, n[2] / r * 127, 0); this.u.push(x < 0 ? uv[0] : uv[2], y < 0 ? uv[3] : uv[1]); this.c.push(cor[0], cor[1], cor[2], lim(ao, 0, 1) * 255); this.m.push(camada, vento * (y > 0 ? 255 : 170), 0, 0); }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); this.nv += 4;
  }
  colunas() { return { p: new Float32Array(this.p), n: new Int8Array(this.n), u: new Float32Array(this.u), c: new Uint8Array(this.c), m: new Uint8Array(this.m), i: new (this.nv > 65535 ? Uint32Array : Uint16Array)(this.i), g: [0, this.i.length, 0, 0] }; }
  geometria(T) { return geometria(T, this.colunas()); }
}
const srgb = v => Math.round(255 * Math.pow(lim(v, 0, 1), 1 / 2.2));

/* Molde de uma árvore: { tronco, folhas } com a base em (0, 0, 0). */
export function molde(nome, sd, leve = false) {
  const e = ESPECIES[nome], R = acaso(sd * 977 + nome.length * 31 + 5), pf = PERFIL[e.forma], H = e.alt, y0 = e.copa, hc = H - y0, cy = y0 + hc * (e.forma === "sombrinha" ? .4 : .45), tr = new Malha(), fo = new Folhagem(), lados = leve ? 5 : 8, M = [MAT.casca, 60, 0, sd * 40 & 255], cb = nome === "eucalipto" ? [196, 186, 170] : nome === "pinheiro" ? [150, 120, 100] : [140, 128, 116];
  /* tronco em três troços, com uma curva leve, e ramos que abrem para a copa */
  const tor = [R() - .5, R() - .5].map(v => v * .05 * H), P = t => [tor[0] * t * t, H * t, tor[1] * t * t], fim = e.forma === "coluna" ? .9 : e.forma === "sombrinha" ? .9 : .72, g = t => e.grosso * (1 - t * .8) * (t < .04 ? 1.45 : 1); const cortes = leve ? [0, .3, fim] : [0, .03, .2, .4, fim]; for (let i = 0; i < cortes.length - 1; i++) tr.tubo(P(cortes[i]), P(cortes[i + 1]), g(cortes[i]), g(cortes[i + 1]), lados, cb, M, i ? .75 : .9);
  const pontas = []; for (let i = 0; i < e.ramos; i++) { const t0 = y0 / H * (.82 + .5 * R()) + (i / e.ramos) * (fim - y0 / H) * .6, A = P(Math.min(t0, fim - .05)), an = i * 2.399 + R(), t = .25 + .55 * R(), r = e.raio * pf(t) * (.46 + .26 * R()), B = [A[0] + Math.cos(an) * r, Math.max(A[1] + .25 * r, y0 + hc * t), A[2] + Math.sin(an) * r], C = [(A[0] + B[0]) / 2 + (R() - .5) * .2 * r, A[1] + (B[1] - A[1]) * .62, (A[2] + B[2]) / 2 + (R() - .5) * .2 * r], q = g(t0) * .62; tr.tubo(A, C, q, q * .66, leve ? 4 : 6, cb, M, .62); tr.tubo(C, B, q * .66, q * .25, leve ? 3 : 5, cb, M, .55); pontas.push(B); if (!leve) for (let k = 0; k < 2; k++) { const D = [B[0] + (R() - .5) * r * .45, B[1] + (R() - .3) * r * .22, B[2] + (R() - .5) * r * .45]; tr.tubo(C, D, q * .4, q * .12, 4, cb, M, .5); } }
  /* a copa é feita de tufos: um em cada ponta de ramo e mais uns quantos à volta, com falhas entre eles, como nas árvores a sério */
  const coluna = e.forma === "coluna", K = coluna ? 9 : Math.round(7 + e.raio * 1.1), tufos = [], n = leve ? Math.round(e.n * .2) : e.n, tam = e.tam * (leve ? 1.95 : 1), centro = [P(.7)[0], cy, P(.7)[2]];
  for (let i = 0; i < K; i++) { const t = coluna ? (i + .5) / K : lim(.16 + .74 * ((i * .618 + R() * .25) % 1), .1, .92), an = i * 2.39996 + R() * .9, rb = coluna ? e.raio * pf(t) : e.raio * (.36 + .17 * R()), r = coluna ? 0 : Math.max(0, e.raio * pf(t) - rb * (.78 + .3 * R())), bx = tor[0] * (t * .5 + .5) ** 2, bz = tor[1] * (t * .5 + .5) ** 2; let c = [bx + Math.cos(an) * r, y0 + hc * t, bz + Math.sin(an) * r]; if (pontas[i] && !coluna) { const q = pontas[i]; c = [c[0] * .2 + q[0] * .8, c[1] * .3 + q[1] * .7, c[2] * .2 + q[2] * .8]; } tufos.push({ c, r: rb, h: coluna ? hc / K * .9 : rb * (e.forma === "sombrinha" ? .55 : .78) }); }
  /* nenhum tufo fica solto no ar: o que não toca em nenhum outro encosta-se à copa */
  if (!coluna) { const d = (a, b) => Math.hypot(a.c[0] - b.c[0], (a.c[1] - b.c[1]) * 1.25, a.c[2] - b.c[2]), F0 = tufos.slice().sort((a, b) => Math.hypot(a.c[0], a.c[1] - cy, a.c[2]) - Math.hypot(b.c[0], b.c[1] - cy, b.c[2])); for (let i = 1; i < F0.length; i++) { const t = F0[i]; let q = null, m = 1e9; for (let j = 0; j < i; j++) { const v = d(t, F0[j]) / (t.r + F0[j].r); if (v < m) { m = v; q = F0[j]; } } if (m > .72) { const k = 1 - .72 / m; for (let j = 0; j < 3; j++) t.c[j] += (q.c[j] - t.c[j]) * k; } } }
  let soma = 0; for (const t of tufos) soma += t.a = t.r * t.r; soma += 1e-6;
  for (const t of tufos) { const q = Math.max(3, Math.round(n * t.a / soma)); for (let i = 0; i < q; i++) {
    const v = 1 - 2 * (i + R()) / q, l = Math.sqrt(Math.max(0, 1 - v * v)), an = i * 2.39996 + R() * .9, d = [Math.cos(an) * l, v, Math.sin(an) * l], k = R() < .2 ? .35 + .4 * R() : .78 + .3 * R(), c = [t.c[0] + d[0] * t.r * k, Math.max(y0 * .86, t.c[1] + d[1] * t.h * k), t.c[2] + d[2] * t.r * k], s = tam * (.62 + .55 * R());
    /* quanto mais fora da copa toda, mais luz */
    const f = [(c[0] - centro[0]) / e.raio, (c[1] - cy) / (hc * .55), (c[2] - centro[2]) / e.raio], prof = lim(Math.hypot(...f), 0, 1.05), alto = lim((c[1] - y0) / hc, 0, 1), ao = (.42 + .58 * prof ** 1.5) * (.66 + .34 * lim(alto * 1.4 + (d[1] > 0 ? .15 : 0), 0, 1)) * (.86 + .14 * k), N = [d[0] + f[0] * .7 + (R() - .5) * 1.1, d[1] + f[1] * .6 + (R() - .35) * .9, d[2] + f[2] * .7 + (R() - .5) * 1.1], b = .62 + .72 * R() ** 1.3, a = 1 + (R() - .5) * .22, cor = [srgb(e.cor[0] * b * a), srgb(e.cor[1] * b), srgb(e.cor[2] * b / a)], ct = [t.c[0] * .6 + centro[0] * .4, t.c[1] * .6 + cy * .4 - t.h * .3, t.c[2] * .6 + centro[2] * .4];
    fo.cartao(c, N, s, (R() - .5) * (coluna ? .5 : 2.6), e.camadas[Math.floor(R() * e.camadas.length)], cor, ao, .35 + .65 * prof, ct, .6);
  } }
  return { tronco: tr, folhas: fo, alt: H, raio: e.raio };
}

/* O tronco e a copa numa só malha de folhas (a casca é mais uma camada), para as árvores leves custarem um só desenho cada espécie. */
export function molderLeve(nome, sd) { const { tronco: t, folhas: f } = molde(nome, sd, true), b = f.nv; for (let i = 0; i < t.nv; i++) { f.p.push(t.p[i * 3], t.p[i * 3 + 1], t.p[i * 3 + 2]); f.n.push(t.n[i * 3] * 127, t.n[i * 3 + 1] * 127, t.n[i * 3 + 2] * 127, 0); f.u.push(t.u[i * 2], t.u[i * 2 + 1]); f.c.push(t.c[i * 4], t.c[i * 4 + 1], t.c[i * 4 + 2], t.c[i * 4 + 3]); f.m.push(F.casca, 0, 0, 0); } for (const L of t.L) for (const i of L) f.i.push(b + i); f.nv += t.nv; return f; }

/* Sebe: um corpo de folhas aparado, ao longo de uma linha [[x, z]…], um pouco irregular, com raminhos soltos a desfazer-lhe as arestas. */
export function sebe(m, fo, L, y, h, g, cor, R, dens = 1) {
  const E = [], c8 = [cor[0] * 1.45, cor[1] * 1.28, cor[2] * .95].map(srgb), M = [MAT.sebe, 0, 0, Math.floor(R() * 255)]; let s0 = 0;
  for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const n = Math.max(1, Math.round(l / .9)); for (let k = E.length ? 1 : 0; k <= n; k++) E.push({ x: a[0] + (b[0] - a[0]) * k / n, z: a[1] + (b[1] - a[1]) * k / n, s: s0 + l * k / n }); s0 += l; }
  if (E.length < 2) return; /* pontas arredondadas */
  for (const q of [0, 1]) { const a = q ? E[E.length - 1] : E[0], b = q ? E[E.length - 2] : E[1], k = Math.min(.45, .22 / (Math.hypot(b.x - a.x, b.z - a.z) || 1)), n = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, s: a.s + (b.s - a.s) * k }; a.ponta = .78; if (q) E.splice(E.length - 1, 0, n); else E.splice(1, 0, n); }
  const PF = [[-.86, 0], [-1, .34], [-.97, .78], [-.66, .985], [0, 1.015], [.66, .985], [.97, .78], [1, .34], [.86, 0]], K = PF.length;
  E.forEach((e, i) => { const a = E[Math.max(0, i - 1)], b = E[Math.min(E.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; e.dx = (b.x - a.x) / l; e.dz = (b.z - a.z) / l; e.y = y(e.x, e.z); const w = g * .44 * (.9 + .2 * R()) * (e.ponta || 1), hh = h * (.95 + .09 * R()) * (e.ponta ? .93 : 1), t = (R() - .5) * .08 * g; e.P = PF.map(([d, v]) => { const D = d * w * (.94 + .12 * R()) + t; return [e.x - e.dz * D, e.y + v * hh * (v > .9 ? .985 + .03 * R() : 1) - (v ? 0 : .08), e.z + e.dx * D]; }); });
  const o = m.nv; for (let i = 0; i < E.length; i++) { const e = E[i], a = E[Math.max(0, i - 1)], b = E[Math.min(E.length - 1, i + 1)]; let u = 0; for (let j = 0; j < K; j++) { const p = e.P[j], q = e.P[Math.min(K - 1, j + 1)], r = e.P[Math.max(0, j - 1)], A = [q[0] - r[0], q[1] - r[1], q[2] - r[2]], B = [b.P[j][0] - a.P[j][0], b.P[j][1] - a.P[j][1], b.P[j][2] - a.P[j][2]], n = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]], l = -Math.hypot(...n) || 1; if (j) u += Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) * (j === 1 || j === K - 1 ? 1 : .5) ; m.ponto(...p, n[0] / l, n[1] / l, n[2] / l, e.s, u, c8, .34 + .66 * Math.min(1, PF[j][1] * 1.15), M); } }
  for (let i = 0; i < E.length - 1; i++) for (let j = 0; j < K - 1; j++) { const q = o + i * K + j; m.tri(q, q + 1, q + K); m.tri(q + 1, q + K + 1, q + K); }
  for (const [e, f] of [[E[0], -1], [E[E.length - 1], 1]]) { const q = m.nv; for (let j = 0; j < K; j++) m.ponto(...e.P[j], e.dx * f, 0, e.dz * f, PF[j][0] * g * .44, PF[j][1] * h, c8, .34 + .6 * PF[j][1], M); for (let j = 1; j < K - 1; j++) f > 0 ? m.tri(q, q + j, q + j + 1) : m.tri(q, q + j + 1, q + j); }
  const q = Math.round(s0 * (3.4 + h * 2.2) * dens); let i = 0; for (let k = 0; k < q; k++) { const t = (k + R()) / q * s0; while (i < E.length - 2 && E[i + 1].s < t) i++; const e = E[i], b = E[i + 1], f = lim((t - e.s) / (b.s - e.s || 1), 0, 1), w = R(), lado = R() < .5 ? 1 : -1, cima = w < .42, v = cima ? h * (.97 + .05 * R()) : h * (.10 + .84 * R()), d = lado * g * .44 * (cima ? .2 + .75 * R() : 1.02 + .08 * R()), s = .30 + .24 * R(), X = e.x + (b.x - e.x) * f, Z = e.z + (b.z - e.z) * f, c = [X - e.dz * d, e.y + (b.y - e.y) * f + v, Z + e.dx * d], N = [-e.dz * lado + (R() - .5) * .8, (cima ? .55 : .25) + (R() - .5) * .5, e.dx * lado + (R() - .5) * .8], k2 = .62 + .42 * R();
    fo.cartao(c, N, s, R() * 6.28, R() < .8 ? F.denso0 + (R() < .4 ? 1 : 0) : F.largo2, cor.map(q => srgb(q * k2)), .5 + .5 * v / h, .25, [c[0] - N[0], c[1] - .6, c[2] - N[2]], .6); }
}
/* Vedação de rede: postes finos e a malha de arame como um pano quase transparente. b: altura do murete em que assenta. */
export function rede(m, fo, L, y, h, b = 0) {
  const g = [120, 126, 124], M = [MAT.liso, 100, 0, 0], cor = [150, 156, 152];
  for (let i = 0; i < L.length - 1; i++) { const a = L[i], c = L[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < .2) continue; const n = Math.max(1, Math.round(l / 2.6)), x = (c[0] - a[0]) / l, z = (c[1] - a[1]) / l, P = k => { const X = a[0] + (c[0] - a[0]) * k / n, Z = a[1] + (c[1] - a[1]) * k / n; return [X, y(X, Z) + b, Z]; };
    for (let k = 0; k <= n; k++) { const p = P(k); if (k < n || i === L.length - 2) m.tubo([p[0], p[1] - .2, p[2]], [p[0], p[1] + h + .06, p[2]], .024, .024, 5, g, M); if (k === n) break; const q = P(k + 1), o = fo.nv; m.no(3, () => { for (const v of [.04, h]) m.tubo([p[0], p[1] + v, p[2]], [q[0], q[1] + v, q[2]], .006, .006, 3, g, M); });
      for (const [r, v] of [[p, 0], [q, 0], [q, h], [p, h]]) { fo.p.push(r[0], r[1] + v, r[2]); fo.n.push(-z * 127, 0, x * 127, 0); fo.c.push(...cor, 255); fo.m.push(F.rede, 0, 0, 0); } const t = l / n; fo.u.push(0, h, t, h, t, 0, 0, 0); fo.i.push(o, o + 1, o + 2, o, o + 2, o + 3); fo.nv += 4; } }
}
/* Bardo de vinha: esteios de cinco em cinco metros, arames e a folhagem entre a altura do joelho e a da cabeça. */
export function vinha(m, fo, L, y, R) {
  const [a, b] = L, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 5)), x = (b[0] - a[0]) / l, z = (b[1] - a[1]) / l, M = [MAT.betao, 90, 0, 0], cor = [.062, .088, .022];
  for (let k = 0; k <= n; k++) { const X = a[0] + x * l * k / n, Z = a[1] + z * l * k / n, Y = y(X, Z); m.caixa(X, Y + .9, Z, .04, 1.05, .04, 0, [150, 146, 138], M, 1, 31); }
  for (let t = .6; t < l; t += 1.15) { const X = a[0] + x * t, Z = a[1] + z * t, Y = y(X, Z); m.no(3, () => m.tubo([X, Y - .1, Z], [X + (R() - .5) * .16, Y + .85, Z + (R() - .5) * .16], .03, .022, 4, [92, 78, 62], [MAT.casca, 80, 0, 0])); }
  const q = Math.round(l * 5.2); for (let k = 0; k < q; k++) { const t = R() * l, h = .72 + 1.2 * Math.pow(R(), .8), lado = R() < .5 ? 1 : -1, d = lado * (.10 + .20 * R()), X = a[0] + x * t - z * d, Z = a[1] + z * t + x * d, s = .55 + .35 * R(), k2 = .7 + .6 * R(); fo.cartao([X, y(X, Z) + h, Z], [-z * lado + (R() - .5) * .9, .3 + (R() - .4) * .7, x * lado + (R() - .5) * .9], s, R() * 6.28, F.largo0 + Math.floor(R() * 3), cor.map(v => srgb(v * k2)), .5 + .5 * h / 1.9, .4, [a[0] + x * t, y(X, Z) + .9, a[1] + z * t], .5); }
}
export { srgb, F as CAMADA };
