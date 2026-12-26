/* Bólide — o carro: um monolugar feito de raiz, com azulejo nos flancos. Também serve de fantasma e de cabina, e é o mesmo dos adversários (rivais.js).
   Referencial do carro: x para a frente, y para cima, z para a direita; a origem está no chão, a meio dos eixos. */
import * as T from "../vendor/three.js";
import { U, LUZ } from "./luz.js";

const TINTA = 0, CARBONO = 1, BORRACHA = 2, METAL = 3, VIDRO = 4, LUZINHA = 5, AZULEJO = 6, TECIDO = 7, DECALQUE = 8, JANTE = 9, PINTURA = 10, LETRA = 11, FLANCO = 12;
export const PINTURAS = { casa: { base: [14, 48, 134], clara: [240, 236, 224], viva: [244, 160, 16] } };
const preto = [22, 22, 25], fosco = [13, 13, 15], cinza = [120, 124, 130];
export const EIXO = 1.72, RODA = .36;
const lim01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const EF = [2.17, .27], ET = [-2.38, .985]; /* onde rodam as lâminas que se abrem: a da frente e a de trás */

/* Que linhas e que colunas ficam de uma malha vista de longe: todas (p = 1), uma em cada duas ou três. Os dois extremos de cada ponta ficam sempre. */
const todas = n => Array.from({ length: n }, (_, j) => j), linhas = (n, p) => p < 2 || n < 5 ? todas(n) : todas(n).filter(j => j < 2 || j > n - 3 || (j - 1) % p === 0), colunas = (n, p, m) => { const k = Math.max(m, Math.round(n / p)); return k >= n ? todas(n) : todas(k).map(j => Math.round(j * n / k)); };
const miudo = p => Math.hypot(...[0, 1, 2].map(j => Math.max(...p.map(q => q[j] || 0)) - Math.min(...p.map(q => q[j] || 0)))) < .3; /* ao longe não se vê */
class Peca {
  /* q: pormenor. 0 é o carro inteiro; 1 e 2 são para o ver a uns metros e ao longe */
  constructor(q = 0) { this.q = q; this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  v(p, n, c, m, u = 0, w = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.c.push(c[0], c[1], c[2], m); this.u.push(u, w); return this.p.length / 3 - 1; }
  /* Uma malha de linhas × colunas de pontos, com normais suaves; cor e material fixos ou por ponto. fecha: as colunas dão a volta.
     Com menos pormenor ficam menos pontos, mas as normais continuam a ser as da forma inteira: a luz é a mesma e a troca não se nota. */
  malha(g, cor, m, o = {}) {
    const L = g.length, C = g[0].length, k = this.p.length / 3, fecha = o.fecha, P = (a, b) => g[Math.min(L - 1, Math.max(0, a))][fecha ? (b + C) % C : Math.min(C - 1, Math.max(0, b))], q0 = o.fixa ? 0 : this.q, la = linhas(L, [1, 2, 3][q0]), cb = fecha ? colunas(C, [1, 2, 4][q0], 4) : linhas(C, [1, 2, 3][q0]), c1 = cb.length; if (q0 > 1 && miudo(g.flat())) return this;
    for (const a of la) for (const b of cb) {
      const e = P(a + 1, b), f = P(a - 1, b), r = P(a, b + 1), l = P(a, b - 1), x1 = e[0] - f[0], y1 = e[1] - f[1], z1 = e[2] - f[2], x2 = r[0] - l[0], y2 = r[1] - l[1], z2 = r[2] - l[2]; let n = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; const q = Math.hypot(...n) || 1, s = o.vira ? -1 : 1; n = n.map(t => t / q * s);
      const p = P(a, b), c = typeof cor === "function" ? cor(p, n, a, b) : cor, uv = o.uv ? o.uv(p, a, b) : [p[0], p[1]]; this.v(p, n, c, c.m === undefined ? m : c.m, uv[0], uv[1]);
    }
    const meio = (l, j, n) => l[j] + ((l[j + 1] === undefined ? n : l[j + 1]) - l[j] - 1 >> 1);
    for (let a = 0; a < la.length - 1; a++) for (let b = 0; b < (fecha ? c1 : c1 - 1); b++) { if (o.fura && o.fura(meio(la, a, L), meio(cb, b, C))) continue; const q = k + a * c1 + b, r = k + a * c1 + (b + 1) % c1, s = q + c1, t = r + c1; if (o.vira) this.i.push(q, r, t, q, t, s); else this.i.push(q, s, t, q, t, r); }
    return this;
  }
  /* Uma casca de secções ao longo de x: { x, y, z, a: meia largura, s: para cima, d: para baixo, e: quanto é quadrada, u: quanto recolhe por baixo } */
  casca(secs, N, cor, m, o = {}) {
    const anel = q => { const r = []; for (let j = 0; j < N; j++) { const t = j / N * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), e = 2 / q.e, sg = v => v < 0 ? -1 : 1; const w = q.a * sg(c) * Math.pow(Math.abs(c), e), b = s < 0 ? Math.pow(-s, e) : 0; r.push([q.x, q.y + (s > 0 ? q.s : q.d) * sg(s) * Math.pow(Math.abs(s), e), (q.z || 0) + w - (q.u && w > 0 ? q.u * b * w / q.a : 0)]); } return r; };
    const g = secs.map(anel); if (o.tampa !== false) { const p = q => { const c = [q.x, q.y, q.z || 0]; return Array.from({ length: N }, () => c.slice()); }; g.unshift(p(secs[0])); g.push(p(secs[secs.length - 1])); }
    return this.malha(g, cor, m, Object.assign({ fecha: true, vira: secs[0].x > secs[secs.length - 1].x }, o));
  }
  tubo(pts, r, cor, m, N = 7, achata = 1, liga = false) {
    if (this.q > 1 && (r[0] || r) < .02) return this;
    const g = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = Math.hypot(...t) || 1; t.forEach((_, j) => t[j] /= q);
      let u = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let e = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]; const w = Math.hypot(...e); e = e.map(v => v / w); u = [e[1] * t[2] - e[2] * t[1], e[2] * t[0] - e[0] * t[2], e[0] * t[1] - e[1] * t[0]]; const R = Array.isArray(r) ? r[i] : r;
      return Array.from({ length: N }, (_, j) => { const an = j / N * 2 * Math.PI, c = Math.cos(an) * R, s = Math.sin(an) * R * achata; return [p[0] + e[0] * c + u[0] * s, p[1] + e[1] * c + u[1] * s, p[2] + e[2] * c + u[2] * s]; });
    }); if (liga) g.push(g[0]); return this.malha(g, cor, m, { fecha: true, vira: false });
  }
  /* Uma asa: perfil fino e curvo que corre em z; pontos { z, x: bordo de ataque, y, c: corda, i: inclinação } */
  asa(pts, cor, m, gros = .09, curva = .1, letra = false) {
    const N = 6, g = pts.map(q => { const r = [], c = Math.cos(q.i), s = Math.sin(q.i), P = (t, l) => { const h = curva * 4 * t * (1 - t) * -q.c + l * gros * q.c * (1.5 * Math.sqrt(t) * (1 - t) + .03), x = t * q.c; return [q.x - x * c - h * s, q.y + x * s + h * c, q.z]; }; for (let j = 0; j <= N; j++) r.push(P(j / N, 1)); for (let j = N; j >= 0; j--) r.push(P(j / N, -1)); return r; });
    const z = pts[pts.length - 1].z; return this.malha(g, letra ? (p, n, a, b) => Object.assign(cor.slice(), { m: b > N ? LETRA : m }) : cor, m, { fecha: true, vira: true, uv: (p, a, b) => letra ? [.5 + p[2] / z * .5, (2 * N + 1 - b) / N] : [p[2], p[0]] }); /* as letras vão por trás, viradas para quem segue o carro */
  }
  /* Uma chapa vertical de contorno livre em (x, y), com a espessura g em z */
  chapa(pts, z, g, cor, m) {
    if (this.q > 1 && g < .012) return this; const k = this.p.length / 3, N = pts.length; for (const s of [1, -1]) for (const p of pts) this.v([p[0], p[1], (p[2] === undefined ? z : p[2]) + s * g / 2], [0, 0, s], cor, m, p[0], p[1]);
    for (let j = 1; j < N - 1; j++) { this.i.push(k, k + j + 1, k + j, k + N, k + N + j, k + N + j + 1); }
    let ar = 0; for (let j = 0; j < N; j++) { const a = pts[j], b = pts[(j + 1) % N]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar > 0) { const f = this.i.length - 6 * (N - 2); for (let j = f; j < this.i.length; j += 3) { const t = this.i[j + 1]; this.i[j + 1] = this.i[j + 2]; this.i[j + 2] = t; } }
    for (let j = 0; j < N; j++) { const a = pts[j], b = pts[(j + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = [(b[1] - a[1]) / l * Math.sign(ar), -(b[0] - a[0]) / l * Math.sign(ar), 0], za = a[2] === undefined ? z : a[2], zb = b[2] === undefined ? z : b[2], e = [this.v([a[0], a[1], za + g / 2], q, cor, m), this.v([b[0], b[1], zb + g / 2], q, cor, m), this.v([b[0], b[1], zb - g / 2], q, cor, m), this.v([a[0], a[1], za - g / 2], q, cor, m)]; if (ar > 0) this.i.push(e[0], e[2], e[1], e[0], e[3], e[2]); else this.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); }
    return this;
  }
  /* Uma folha fina e curva em pé (ou deitada): linhas { altura, z, x da frente, x de trás }, com a espessura g */
  folha(l, g, cor, m, deitada) {
    const K = 4, q = l.map(([y, z, a, b]) => Array.from({ length: 2 * K + 2 }, (_, j) => { const n = j <= K, u = (n ? j : 2 * K + 1 - j) / K, s = (n ? 1 : -1) * g / 2; return [a + (b - a) * u, y + (deitada ? s : 0), z + (deitada ? 0 : s)]; }));
    return this.malha(q, typeof cor[0] === "number" ? cor : (p, n, a) => cor(p, a), m, { fecha: true, vira: !!deitada === false });
  }
  bloco(x0, x1, y0, y1, z0, z1, cor, m, uv) {
    if (this.q > 1 && miudo([[x0, y0, z0], [x1, y1, z1]])) return this; const F = [[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]]];
    for (const f of F) { const k = [0, 1, 2, 3].map(j => this.v(f[j], f[4], cor, m, uv ? [uv[0], uv[2], uv[2], uv[0]][j] : f[j][0], uv ? [uv[1], uv[1], uv[3], uv[3]][j] : f[j][1])); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); } return this;
  }
  /* Torno à volta de z: perfil [raio, z, cor, material] */
  torno(perfil, N) { return this.malha(perfil.map(q => Array.from({ length: N }, (_, j) => { const a = j / N * 2 * Math.PI; return [q[0] * Math.cos(a), q[0] * Math.sin(a), q[1]]; })), (p, n, a) => Object.assign(perfil[a][2].slice(), { m: perfil[a][3] }), 0, { fecha: true, vira: true, fixa: true, uv: p => [p[0], p[1]] }); }
  /* Repete em espelho (z → −z) tudo o que se juntou desde a marca */
  marca() { return [this.p.length / 3, this.i.length]; }
  espelha([v0, i0]) { const v1 = this.p.length / 3, i1 = this.i.length, k = v1 - v0; for (let j = v0; j < v1; j++) { this.p.push(this.p[j * 3], this.p[j * 3 + 1], -this.p[j * 3 + 2]); this.n.push(this.n[j * 4], this.n[j * 4 + 1], -this.n[j * 4 + 2], 0); this.c.push(...this.c.slice(j * 4, j * 4 + 4)); this.u.push(this.u[j * 2], this.u[j * 2 + 1]); } for (let j = i0; j < i1; j += 3) this.i.push(this.i[j] + k, this.i[j + 2] + k, this.i[j + 1] + k); return this; }
  geo() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new T.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute("aCor", new T.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute("aUv", new T.BufferAttribute(new Float32Array(this.u), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(this.i), 1)); return g; }
}

/* ---------- As formas ---------- */
const mist = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/* Um monolugar dos de agora: bico baixo pousado na asa, chassis alto à frente, flancos com a boca em cima, cavados por baixo e a descer para trás,
   tomada de ar por cima da cabeça, barbatana, difusor largo e asas que se abrem. */
function corpo(tinta, q0 = 0) {
  const f = new Peca(q0), t = new Peca(q0), { base, clara, viva } = tinta, S = (x, y, a, s, d, e, z, u) => ({ x, y, a, s, d, e, z, u });
  const pele = p => { const c = p[1] < .12 + lim01((1.9 - p[0]) / 1.2) * .1; return Object.assign((c ? preto : base).slice(), { m: c ? CARBONO : PINTURA }); };
  const secs = [S(2.83, .192, .04, .012, .012, 2), S(2.81, .194, .082, .028, .026, 2.3), S(2.72, .206, .106, .044, .04, 2.6), S(2.5, .258, .124, .06, .062, 2.8), S(2.2, .342, .143, .08, .092, 3), S(1.95, .405, .158, .098, .12, 3.2), S(1.7, .452, .174, .116, .15, 3.4), S(1.4, .484, .195, .131, .19, 3.5), S(1.1, .5, .226, .142, .245, 3.6), S(.8, .503, .264, .152, .3, 3.6), S(.6, .5, .292, .159, .33, 3.7), S(.4, .49, .314, .163, .34, 3.8), S(.2, .48, .331, .163, .35, 3.9), S(0, .475, .34, .163, .36, 3.9), S(-.2, .47, .341, .169, .365, 3.8), S(-.42, .47, .33, .187, .37, 3.6)];
  const N = 36, C0 = 10, C1 = 15, fura = (a, b) => a > C0 && a <= C1 && b >= 5 && b <= 12; /* a boca da cabina */
  f.casca(secs, N, pele, TINTA, { fura, uv: p => [p[0], p[2]] });
  /* rebordo da cabina, almofadado */
  const anel = (q, j) => { const an = j / N * 2 * Math.PI, c = Math.cos(an), s = Math.sin(an), e = 2 / q.e; return [q.x, q.y + q.s * Math.pow(s, e) + .006, Math.sign(c) * q.a * Math.pow(Math.abs(c), e)]; }, bordo = []; for (let k = C1; k >= C0; k--) bordo.push(anel(secs[k], 5)); for (let j = 6; j <= 12; j++) bordo.push(anel(secs[C0], j)); for (let k = C0; k <= C1; k++) bordo.push(anel(secs[k], 13)); f.tubo(bordo, .024, fosco, TECIDO, 7);
  /* por dentro: um poço escuro */
  f.malha([.6, .3, 0, -.44].map(x => [[x, .635, -.268], [x, .34, -.25], [x, .3, 0], [x, .34, .25], [x, .635, .268]]), fosco, TECIDO, { vira: true }); f.bloco(.58, .62, .3, .64, -.27, .27, fosco, TECIDO);
  /* halo, de carbono */
  const H = [[-.66, .7, .27], [-.47, .795, .29], [-.2, .872, .292], [.05, .902, .264], [.27, .91, .2], [.42, .905, .11], [.475, .902, 0]], halo = H.concat(H.slice(0, -1).reverse().map(q => [q[0], q[1], -q[2]])); f.tubo(halo, .026, preto, TINTA, 10, .8); const pil = new Peca(q0); pil.tubo([[.74, .63, 0], [.655, .74, 0], [.56, .845, 0], [.475, .898, 0]], [.03, .019, .017, .023], preto, TINTA, 9, 1);
  /* espelhos, a sonda da velocidade do ar e as câmaras do bico */
  let k = f.marca(); f.casca([S(.63, .735, .05, .02, .02, 2.4, .64), S(.59, .735, .104, .037, .035, 2.8, .64), S(.53, .735, .116, .043, .041, 3, .64), S(.505, .735, .114, .042, .04, 3, .64)], 14, viva, TINTA, {}); f.bloco(.499, .504, .701, .77, .537, .743, [140, 160, 180], VIDRO); f.tubo([[.56, .7, .62], [.58, .62, .5], [.6, .59, .3]], .01, preto, CARBONO, 5, 2); f.tubo([[.54, .7, .72], [.46, .6, .69]], .008, preto, CARBONO, 5, 2); f.casca([S(2.36, .345, .012, .012, .012, 2, .168), S(2.34, .345, .026, .02, .02, 2.4, .168), S(2.2, .37, .024, .018, .018, 2.4, .17)], 8, preto, TINTA, {}); f.espelha(k); f.tubo([[1.86, .53, 0], [1.87, .6, 0], [1.96, .605, 0]], .006, cinza, METAL, 5);
  /* suspensão da frente: triângulos largos e finos, tirante e direção */
  k = f.marca(); for (const [a, b, r] of [[[2.02, .5, .14], [EIXO + .05, .478, .67], .0125], [[1.36, .57, .17], [EIXO - .04, .478, .67], .0125], [[2.02, .31, .13], [EIXO + .06, .225, .67], .0135], [[1.33, .32, .17], [EIXO - .05, .225, .67], .0135], [[1.6, .56, .16], [EIXO, .25, .65], .011], [[1.92, .42, .15], [EIXO + .13, .4, .67], .01]]) f.tubo([a, b], r, preto, CARBONO, 6, 2.6); f.espelha(k);
  /* condutas dos travões, por dentro das rodas da frente */
  k = f.marca(); f.casca([S(EIXO + .19, .36, .03, .13, .13, 2.6, .655), S(EIXO + .1, .36, .036, .2, .2, 2.4, .66), S(EIXO - .12, .36, .036, .2, .2, 2.4, .66), S(EIXO - .2, .36, .03, .13, .13, 2.6, .655)], 16, preto, CARBONO, {}); f.espelha(k);

  /* ---------- Asa da frente: a lâmina de baixo fica; as duas de cima abrem ---------- */
  k = f.marca(); const lamina = (g, [dx, c, y, inc], cor, m, px, py) => g.asa([0, .13, .22, .34, .46, .58, .7, .82, .92].map(z => { const w = Math.max(0, z - .15) / .77, q = 1 - .1 * w, sobe = z < .2 ? .016 : .012 * w; return { z, x: 2.9 - dx - .27 * w * w - px, y: y + sobe + (dx ? .035 * (1 - w) : 0) - py, c: c * q, i: inc * (.6 + .4 * w) }; }), cor, m, .1, .13);
  lamina(f, [0, .24, .07, .05], preto, CARBONO, 0, 0); lamina(f, [.22, .17, .102, .22], base, TINTA, 0, 0); f.espelha(k);
  k = f.marca(); f.folha([[.03, .915, 2.64, 2.06], [.1, .945, 2.63, 2.05], [.2, .957, 2.52, 2.045], [.29, .95, 2.36, 2.05], [.335, .935, 2.24, 2.07]], .013, base, PINTURA); f.folha([[.028, .915, 2.62, 2.1], [.03, 1.0, 2.5, 2.09]], .011, preto, CARBONO, true); f.espelha(k); f.bloco(2.56, 2.66, .085, .2, -.112, -.098, preto, CARBONO); f.bloco(2.56, 2.66, .085, .2, .098, .112, preto, CARBONO);
  const ab = new Peca(q0); k = ab.marca(); lamina(ab, [.37, .145, .15, .44], clara, TINTA, EF[0], EF[1]); lamina(ab, [.48, .105, .208, .68], viva, TINTA, EF[0], EF[1]); ab.espelha(k);

  /* ---------- Atrás da cabina: tampa do motor, tomada de ar, barbatana ---------- */
  const capa = p => { const c = p[0] < -2.12 || p[1] < .2; return Object.assign((c ? preto : base).slice(), { m: c ? CARBONO : PINTURA }); };
  t.casca([S(-.38, .56, .2, .09, .43, 2.6), S(-.44, .56, .245, .17, .43, 2.7), S(-.55, .56, .225, .245, .43, 2.6), S(-.75, .55, .2, .265, .42, 2.4), S(-1.0, .53, .185, .25, .4, 2.3), S(-1.35, .48, .165, .22, .35, 2.2), S(-1.7, .43, .135, .16, .28, 2.1), S(-2.0, .4, .1, .11, .2, 2.2), S(-2.26, .38, .072, .075, .12, 2.6), S(-2.42, .37, .055, .055, .07, 3)], 30, capa, TINTA, { uv: p => [p[0], p[1] * 1.15] });
  t.casca([S(-.425, .878, .112, .07, .072, 3), S(-.445, .876, .127, .083, .088, 3), S(-.56, .868, .13, .088, .11, 2.8), S(-.8, .84, .108, .083, .13, 2.5), S(-1.15, .775, .072, .068, .13, 2.3), S(-1.6, .66, .036, .045, .1, 2.1), S(-1.9, .57, .012, .02, .05, 2)], 24, base, PINTURA, {});
  t.casca([S(-.4235, .878, .094, .054, .056, 3), S(-.415, .878, .092, .052, .054, 3)], 16, fosco, TECIDO, {}); t.chapa([[-.42, .822], [-.42, .934], [-.45, .934], [-.45, .822]], 0, .012, preto, CARBONO); /* boca da tomada de ar, com a divisória */
  t.chapa([[-.95, .9], [-1.2, .885], [-1.98, .815], [-2.06, .79], [-2.03, .48], [-1.7, .55], [-1.0, .76]], 0, .012, base, PINTURA); /* barbatana */
  t.casca([S(-.5, .99, .03, .018, .02, 3, 0), S(-.51, .99, .034, .022, .022, 3, 0), S(-.62, .985, .03, .02, .022, 3, 0)], 10, preto, TINTA, {}); k = t.marca(); t.casca([S(-.52, .995, .055, .02, .018, 3, .085), S(-.53, .995, .058, .023, .02, 3, .085), S(-.6, .993, .054, .02, .018, 3, .085)], 10, viva, TINTA, {}); t.espelha(k); /* câmara de televisão */
  /* flancos: boca larga em cima, cavados por baixo, a descer para trás até ao fundo */
  k = t.marca(); const flanco = p => { const c = p[1] < .13; return Object.assign((c ? preto : base).slice(), { m: c ? CARBONO : PINTURA }); };
  t.casca([S(.52, .55, .2, .052, .05, 5, .5, 0), S(.5, .55, .216, .066, .064, 5, .504, .005), S(.42, .546, .234, .08, .1, 5, .512, .03), S(.26, .535, .25, .092, .19, 4.6, .516, .1), S(.04, .515, .262, .1, .31, 4.2, .506, .19), S(-.3, .475, .265, .106, .385, 4, .486, .19), S(-.7, .408, .25, .106, .33, 3.7, .45, .14), S(-1.1, .33, .21, .1, .255, 3.3, .386, .09), S(-1.45, .262, .155, .09, .19, 3, .3, .05), S(-1.8, .2, .1, .065, .13, 2.6, .2, .02)], 34, flanco, TINTA, { uv: p => [p[0], p[1] + Math.abs(p[2]) * .8] });
  t.casca([S(.5245, .55, .182, .037, .036, 5, .5), S(.516, .55, .18, .036, .035, 5, .5)], 18, fosco, TECIDO, {}); t.espelha(k);
  /* fundo: prancha, bordos levantados, lâminas à entrada e as pranchas atrás das rodas da frente */
  t.bloco(-1.8, .95, .045, .07, -.3, .3, fosco, CARBONO); k = t.marca();
  t.malha([[1.02, .062, .3, .45], [.7, .055, .3, .72], [.3, .055, .3, .8], [-.9, .055, .3, .8], [-1.24, .055, .3, .74], [-1.36, .06, .3, .56], [-1.62, .065, .28, .55]].map(q => [[q[0], q[1], 0], [q[0], q[1], q[2]], [q[0], q[1], q[3] - .035], [q[0], q[1] + .038, q[3]], [q[0], q[1] + .022, q[3] - .035], [q[0], q[1] + .022, 0]]), preto, CARBONO, { vira: true });
  for (const [z, h] of [[.36, .2], [.47, .18], [.58, .15]]) t.chapa([[1.0 - (z - .36) * .6, .065, z], [.94 - (z - .36) * .6, h, z + .015], [.62, h - .04, z + .05], [.5, .065, z + .05]], z, .009, fosco, CARBONO);
  t.folha([[.07, .725, .98, .46], [.2, .735, .97, .45], [.33, .73, .9, .46], [.4, .715, .8, .5]], .012, base, PINTURA); t.espelha(k);
  /* difusor: um arco largo, com paredes e lâminas, escuro por dentro */
  const DF = [[-1.62, .06, .52], [-1.8, .085, .525], [-1.98, .145, .53], [-2.16, .225, .535], [-2.34, .315, .54]]; t.malha(DF.map(([x, y, z]) => [-1, -.72, -.4, 0, .4, .72, 1].map(w => [x, y - (Math.abs(w) > .9 ? .03 : 0), w * z])), fosco, CARBONO, { vira: true }); t.malha(DF.map(([x, y, z]) => [-1, -.72, -.4, 0, .4, .72, 1].map(w => [x, y + .02 - (Math.abs(w) > .9 ? .03 : 0), w * z])), preto, CARBONO, {});
  t.asa([-.54, -.4, 0, .4, .54].map(z => ({ z, x: -2.32, y: .325 - (Math.abs(z) > .5 ? .03 : 0), c: .055, i: .9 })), preto, CARBONO, .16, .06); k = t.marca(); for (const [z, g, y] of [[.538, .014, .12], [.35, .009, .19], [.17, .009, .19]]) t.chapa([[-1.6, .05], [-1.75, .075], [-2.33, .3], [-2.345, .285], [-2.335, y + .02], [-2.3, y], [-1.7, .05]], z, g, z > .5 ? preto : fosco, CARBONO); t.espelha(k);
  /* suspensão de trás, semieixos e as lâminas das condutas dos travões */
  k = t.marca(); for (const [a, b, r] of [[[-1.4, .52, .15], [-EIXO + .05, .485, .6], .0135], [[-2.05, .49, .08], [-EIXO - .05, .485, .6], .0135], [[-1.38, .26, .15], [-EIXO + .06, .225, .6], .0145], [[-2.08, .27, .08], [-EIXO - .06, .225, .6], .0145], [[-1.58, .57, .1], [-EIXO, .27, .58], .012]]) t.tubo([a, b], r, preto, CARBONO, 6, 2.6); t.tubo([[-EIXO, .35, .08], [-EIXO, .355, .6]], .03, preto, CARBONO, 8);
  t.casca([S(-EIXO + .2, .36, .026, .13, .13, 2.6, .57), S(-EIXO + .1, .36, .032, .21, .21, 2.4, .572), S(-EIXO - .12, .36, .032, .21, .21, 2.4, .572), S(-EIXO - .2, .36, .026, .13, .13, 2.6, .57)], 16, preto, CARBONO, {}); for (const y of [.2, .3, .4, .5]) t.asa([.47, .56].map(z => ({ z, x: -EIXO - .08, y: y + (z - .47) * .12, c: .16, i: .3 })), fosco, CARBONO, .08, .1); t.espelha(k);

  /* ---------- Asa de trás: uma lâmina fixa, outra que se abre, os lados curvos, o pescoço de cisne e a de baixo ---------- */
  k = t.marca(); t.asa([0, .16, .34, .45, .5].map(z => ({ z, x: -2.0 - Math.max(0, z - .34) * .12, y: .772 + (z > .3 ? (z - .3) * .11 : 0), c: .285, i: .15 })), preto, CARBONO, .11, .14); t.asa([0, .2, .42, .47].map(z => ({ z, x: -2.1, y: .425, c: .15, i: .22 })), preto, CARBONO, .1, .12); t.asa([0, .2, .42, .47].map(z => ({ z, x: -2.2, y: .487, c: .11, i: .5 })), base, TINTA, .1, .12);
  t.folha([[.992, .462, -2.07, -2.39], [.974, .497, -2.01, -2.44], [.91, .516, -1.965, -2.475], [.72, .518, -1.975, -2.48], [.58, .508, -2.03, -2.465], [.44, .486, -2.09, -2.425], [.34, .455, -2.13, -2.39]], .014, base, PINTURA); t.chapa([[-2.478, .64], [-2.478, .92], [-2.462, .92], [-2.462, .64]], .5165, .012, [255, 30, 20], LUZINHA); t.espelha(k);
  t.chapa([[-2.2, .43], [-2.06, .6], [-1.985, .74], [-1.955, .83], [-1.975, .872], [-2.03, .885], [-2.14, .872], [-2.14, .85], [-2.04, .855], [-2.015, .835], [-2.03, .76], [-2.12, .6], [-2.3, .43]], 0, .022, preto, CARBONO);
  t.casca([S(-2.06, .885, .012, .012, .012, 2), S(-2.09, .888, .026, .024, .024, 2.2), S(-2.24, .905, .024, .022, .024, 2.2), S(-2.3, .92, .01, .01, .01, 2)], 10, viva, TINTA, {}); /* o motor da asa */
  const lp = new Peca(q0); lp.asa([-.475, -.36, -.2, 0, .2, .36, .475].map(z => ({ z, x: -2.255 - ET[0], y: .82 + (Math.abs(z) > .4 ? .01 : 0) - ET[1], c: .21, i: .92 })), viva, TINTA, .1, .1, true);
  /* escape, válvulas, luz de trás */
  t.tubo([[-2.14, .535, 0], [-2.34, .55, 0]], .052, cinza, METAL, 14); t.tubo([[-2.335, .55, 0], [-2.31, .55, 0]], .043, fosco, TECIDO, 12); k = t.marca(); t.tubo([[-2.14, .56, .07], [-2.31, .575, .078]], .017, cinza, METAL, 8); t.espelha(k); t.casca([S(-2.4, .37, .052, .055, .062, 3), S(-2.49, .365, .046, .075, .08, 4), S(-2.5, .365, .042, .07, .076, 4)], 14, preto, CARBONO, {}); t.bloco(-2.508, -2.5, .3, .425, -.03, .03, [255, 30, 20], LUZINHA);
  return { frente: f.geo(), tras: t.geo(), pilar: pil.geo(), abreF: ab.geo(), abreT: lp.geo() };
}
/* O piloto: só o capacete e os ombros */
function piloto(tinta, q0) {
  const g = new Peca(q0), S = (x, y, a, s, d, e) => ({ x, y, a, s, d, e }), cor = p => p[0] > .06 && p[1] > .7 && p[1] < .775 ? Object.assign([16, 18, 26], { m: VIDRO }) : p[1] > .82 ? tinta.viva : Math.abs(p[1] - .8) < .02 ? tinta.clara : tinta.base;
  g.casca([.155, .14, .1, .05, 0, -.05, -.09, -.12, -.13].map(x => { const r = Math.sqrt(Math.max(0, 1 - (x - .012) * (x - .012) / .0208)); return S(x - .1, .735, .118 * r + .003, .132 * r + .003, .125 * r + .003, 2.2); }), 22, p => cor([p[0] + .1, p[1], p[2]]), TINTA, {}); g.casca([S(.02, .5, .15, .09, .1, 2.5), S(-.12, .53, .24, .1, .15, 2.6), S(-.3, .53, .24, .1, .15, 2.6)], 16, tinta.clara, TECIDO, {}); return g.geo();
}
/* Uma roda, com o lado de fora em +z */
function roda(larg, tinta, q0 = 0) {
  const g = new Peca(), R = RODA, h = larg / 2, b = [36, 36, 38], f = [244, 176, 24], P = q0 ? [[.06, -h * .75, fosco, METAL], [.3, -h, b, BORRACHA], [R, -h * .7, b, BORRACHA], [R, h * .7, b, BORRACHA], [.332, h * .96, b, BORRACHA], [.31, h, q0 > 1 ? [76, 60, 34] : f, BORRACHA], [.29, h, b, BORRACHA], [.225, h * .93, b, BORRACHA], [.22, h * .8, tinta.base, JANTE], [0, h * .76, tinta.base, JANTE]].filter((_, j) => q0 < 2 || ![1, 4, 6, 7].includes(j)) : [[.06, -h * .7, fosco, METAL], [.2, -h * .75, fosco, METAL], [.225, -h * .96, b, BORRACHA], [.3, -h, b, BORRACHA], [.345, -h * .93, b, BORRACHA], [R - .003, -h * .76, b, BORRACHA], [R, -h * .4, b, BORRACHA], [R, h * .4, b, BORRACHA], [R - .003, h * .76, b, BORRACHA], [.345, h * .93, b, BORRACHA], [.322, h * .985, b, BORRACHA], [.318, h * .99, f, BORRACHA], [.3, h, f, BORRACHA], [.296, h, b, BORRACHA], [.236, h * .97, b, BORRACHA], [.232, h * .93, [120, 122, 128], METAL], [.224, h * .9, [120, 122, 128], METAL], [.22, h * .8, tinta.base, JANTE], [.05, h * .72, tinta.base, JANTE], [.045, h * .8, tinta.viva, METAL], [0, h * .8, tinta.viva, METAL]];
  return g.torno(P, [30, 14, 8][q0]).geo();
}
/* O volante com as luvas; o ecrã usa a textura do painel (uv 0 a 1) */
function volante(tinta) {
  const luva = [46, 56, 84], dedo = [58, 70, 102];
  const g = new Peca(), c = [30, 30, 34]; g.casca([{ x: .022, y: 0, z: 0, a: .09, s: .07, d: .062, e: 4 }, { x: .016, y: 0, z: 0, a: .099, s: .08, d: .07, e: 4.4 }, { x: -.01, y: 0, z: 0, a: .1, s: .082, d: .071, e: 4.6 }, { x: -.013, y: 0, z: 0, a: .096, s: .078, d: .067, e: 4.6 }], 28, c, CARBONO, {}); g.bloco(-.0185, -.012, -.016, .068, -.066, .066, [12, 12, 14], DECALQUE, [0, 0, 1, 1]);
  const pega = [[0, .07, .09], [-.002, .08, .118], [-.004, .06, .14], [-.004, .01, .146], [-.004, -.045, .138], [0, -.068, .112], [0, -.06, .088]]; let k = g.marca(); g.tubo(pega, .0165, c, TECIDO, 9); /* luva: palma, dedos e polegar */
  g.casca([{ x: -.074, y: .0, z: .152, a: .031, s: .038, d: .036, e: 2.3 }, { x: -.05, y: .006, z: .155, a: .036, s: .046, d: .043, e: 2.5 }, { x: -.015, y: .008, z: .155, a: .036, s: .05, d: .046, e: 2.6 }, { x: .02, y: .006, z: .148, a: .026, s: .044, d: .04, e: 2.5 }], 16, luva, TECIDO, {}); for (let j = 0; j < 4; j++) g.tubo([[-.004, .041 - j * .0225, .176], [.022, .042 - j * .0225, .166], [.031, .042 - j * .0225, .144], [.02, .041 - j * .0225, .124], [-.006, .04 - j * .0225, .119]], [.0115, .012, .012, .0115, .009], j % 2 ? luva : dedo, TECIDO, 8); g.tubo([[-.052, .03, .142], [-.04, .048, .124], [-.027, .05, .102], [-.022, .048, .094]], [.015, .0135, .012, .008], dedo, TECIDO, 8); g.tubo([[.03, .05, .06], [.034, .05, .125]], .012, cinza, METAL, 6); g.espelha(k);
  for (const [y, z, q] of [[.06, -.081, [220, 50, 40]], [.06, .081, [60, 150, 230]], [.03, -.083, [240, 180, 40]], [.03, .083, [60, 200, 90]], [0, -.083, [230, 230, 230]], [0, .083, [230, 60, 160]], [-.042, -.05, [60, 150, 230]], [-.042, .05, [240, 120, 30]], [-.046, 0, [240, 240, 236]], [-.036, -.024, [220, 50, 40]], [-.036, .024, [60, 200, 90]]]) g.tubo([[-.012, y, z], [-.021, y, z]], .0075, q, TINTA, 7), g.tubo([[-.0205, y, z], [-.021, y, z]], [.0075, .001], q, TINTA, 7);
  return g.geo();
}
/* Um braço, da mão (origem) ao cotovelo (x = −1): estica-se entre os dois a cada quadro */
const braco = tinta => new Peca().casca([[0, .036], [-.0495, .037], [-.0505, .041], [-.1045, .0425], [-.1055, .038], [-.1275, .0385], [-.1285, .0385], [-.3, .043], [-.5, .046], [-1, .058]].map(([x, r]) => ({ x, y: 0, z: 0, a: r, s: r, d: r, e: 2 })), 14, p => p[0] > -.05 ? [46, 56, 84] : p[0] > -.105 ? tinta.viva : p[0] > -.128 ? tinta.clara : [15, 28, 70], TECIDO, {}).geo();

/* ---------- O material ---------- */
const MARCAS = { base: [1, 0, 0], clara: [2, 0, 0], viva: [3, 0, 0] }; let letras = null;
/* As letras e a senha da pintura, em três máscaras: vermelho a tinta, verde o papel da senha, azul os dois riscos. A senha é a do logótipo. */
function folha(alt) { const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = 1024; c.height = alt; x.fillStyle = "#000"; x.fillRect(0, 0, 1024, alt); x.textAlign = "center"; x.textBaseline = "alphabetic"; return x; }
const textura = x => { const t = new T.CanvasTexture(x.canvas); t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
function senha(x, cx, cy, n) {
  x.save(); x.translate(cx, cy); x.scale(2.32, 2.32); x.translate(-50, -50); let d = "M26 16.5"; const p = "h1.5a2.5 2.5 0 0 0 5 0h1.5", q = "h-1.5a2.5 2.5 0 0 0 -5 0h-1.5"; for (let j = 0; j < 6; j++) d += p; d += "v67"; for (let j = 0; j < 6; j++) d += q; x.fillStyle = "#0f0"; x.fill(new Path2D(d + "z")); x.strokeStyle = "#0ff"; x.lineWidth = 2.8; x.stroke(new Path2D("M32 26.5H68M32 73.5H68")); x.fillStyle = "#ff0"; x.font = (n > 9 ? 44 : 52) + "px Cartaz, Georgia, serif"; x.fillText(n, 50, n > 9 ? 65 : 68); x.restore();
}
/* Um texto ao meio de uma faixa: estica-se até max vezes, ou encolhe-se, para a encher sem sair dela. */
function linha(x, txt, x0, y, larg, alt, tipo, corpo, max) { x.save(); x.beginPath(); x.rect(x0, y, larg, alt); x.clip(); x.fillStyle = "#f00"; x.font = tipo.replace("$", corpo); const w = x.measureText(txt).width; x.translate(x0 + larg / 2, y + alt * .5 + corpo * .35); x.scale(Math.min(max, larg * .953125 / w), 1); x.fillText(txt, 0, 0); x.restore(); }
const NA_ASA = "800 $px Jost, sans-serif";
/* A folha do carro de quem joga. q: { senha, equipa, tipo, curto }, numa corrida com amigos: a equipa que escolheu nos flancos e o nome dele na asa de trás, como o veem os outros (folhaDe). */
function letra(q) {
  if (!q && letras) return letras; const x = folha(512);
  const escreve = (txt, cx, y, larg, tipo, estica, cor) => { x.save(); x.fillStyle = cor; let t = 170; x.font = tipo.replace("$", t); t = t * larg / estica / x.measureText(txt).width; x.font = tipo.replace("$", t.toFixed(1)); x.translate(cx, y); x.scale(estica, 1); x.fillText(txt, 0, 0); x.restore(); };
  if (q && q.senha > 1) linha(x, q.equipa, 0, 0, 1024, 160, q.tipo, 132, 1.3); else escreve("Sala de Espera", 512, 114, 980, "$px Cartaz, Georgia, serif", 1, "#f00");
  if (q) linha(x, q.curto.toUpperCase(), 0, 165, 1024, 160, NA_ASA, 165, 1.95); else escreve("SALA DE ESPERA", 512, 272, 920, "$px Cartaz, Georgia, serif", 1.02, "#f00"); senha(x, 100, 426, String(q ? q.senha : 1));
  return q ? textura(x) : letras = textura(x);
}
/* A folha dos outros carros: dez senhas, os nomes das equipas para os flancos e os de quem os conduz para a asa de trás (ver SENHA, NOME e ASA). l: [{ senha, equipa, tipo, curto }]; velha: a folha a escrever de novo */
export function folhaDe(l, velha) {
  const x = velha ? velha.image.getContext("2d") : folha(1024); if (velha) { x.fillStyle = "#000"; x.fillRect(0, 0, 1024, 1024); velha.needsUpdate = true; }
  l.forEach((q, j) => { const x0 = j % 2 * 512; senha(x, j % 5 * 204 + 100, (j / 5 | 0) * 182 + 91, String(q.senha)); linha(x, q.equipa, x0, 364 + (j / 2 | 0) * 72, 512, 72, q.tipo, 66, 1.3); linha(x, q.curto.toUpperCase(), x0, 724 + (j / 2 | 0) * 60, 512, 60, NA_ASA, 62, 2.6); }); return velha || textura(x);
}
/* As cores da equipa vão na forma do carro por marcas (MARCAS), e a placa gráfica troca-as pelas de cada um. */
const TROCA = (b, c, v) => `int marca = aCor.g + aCor.b < .001 ? int(aCor.r * 255. + .5) : 0; vec3 cor = marca == 1 ? ${b} : marca == 2 ? ${c} : marca == 3 ? ${v} : aCor.rgb;`, um = c => new T.Vector3(...c.map(v => v / 255));
const linear = c => new T.Vector3(...c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }));
/* Vários carros de uma vez: cada um traz, por instância, onde está (iX, iY e iZ são as linhas da matriz), como mexe as peças (iMov: ângulo das rodas, volante, asas, qual é),
   o que se vê nele (iEst: rodas a girar, travões em brasa, luz de trás) e as três cores da equipa. A placa gráfica roda as rodas e abre as asas. */
const VERTICES = /* glsl */`uniform sampler2D uSombra; uniform vec4 uSombraT; attribute vec4 aCor, iX, iY, iZ, iMov, iEst, iBase, iClara, iViva; attribute vec2 aUv; varying vec3 vP, vN, vL, vC; varying vec2 vU; varying float vS; flat varying float vM, vQual; flat varying vec3 uBase, uClara, uViva; flat varying vec4 vEst;
      vec3 clara(vec3 c) { return c * c * (c * .305306011 + .682171111) + c * .012522878; }
      vec2 gira(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
      void main() {
        int cod = int(aCor.a * 255. + .5), peca = cod / 16; vM = float(cod - peca * 16); vec3 p = position, n = normal; vL = position; vU = aUv; vQual = iMov.w; vEst = vec4(iEst.xyz, iY.w);
        if (peca == 1 || peca == 2) { vec2 e = peca == 1 ? vec2(${EF}) : vec2(${ET}); float a = iMov.z * (peca == 1 ? .34 : .84); p.xy = e + gira(p.xy - e, a); n.xy = gira(n.xy, a); }
        else if (peca > 2) { vec3 e = vec3(peca < 5 ? ${EIXO} : -${EIXO}, ${RODA}, peca == 3 ? .83 : peca == 4 ? -.83 : 0.); p -= e; p.xy = gira(p.xy, -iMov.x); n.xy = gira(n.xy, -iMov.x); if (peca < 5) { p.xz = gira(p.xz, iMov.y); n.xz = gira(n.xz, iMov.y); } p += e; }
        vec4 w = vec4(p, 1.); vP = vec3(dot(iX, w), dot(iY, w), dot(iZ, w)); vN = vec3(dot(iX.xyz, n), dot(iY.xyz, n), dot(iZ.xyz, n));
        ${TROCA("iBase.rgb", "iClara.rgb", "iViva.rgb")} vC = cor; uBase = clara(iBase.rgb); uClara = clara(iClara.rgb); uViva = clara(iViva.rgb);
        vec2 q = (vP.xz - uSombraT.xy) * uSombraT.zw; vS = texture2D(uSombra, q).r; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }`;
/* O que muda no resto da pintura: de onde vêm as cores e o estado, e onde está na folha das letras a senha, o nome no flanco e o que se lê na asa de trás. */
const UM = /* glsl */`uniform vec3 uBase, uClara, uViva; uniform float uGira, uTrava, uLuzes, uAltura, uAlfa; const float FOLHA = 512.;
      #define SENHA vec4(0., 326., 200., 182.)
      #define NOME vec4(0., 0., 1024., 160.)
      #define ASA vec2(vU.x, (187. + vU.y * 160.) / 512.)
`, VARIOS = /* glsl */`flat varying vec3 uBase, uClara, uViva; flat varying vec4 vEst; flat varying float vQual; const float FOLHA = 1024., uAlfa = 1.;
      #define uGira vEst.x
      #define uTrava vEst.y
      #define uLuzes vEst.z
      #define uAltura vEst.w
      #define SENHA vec4(mod(vQual, 5.) * 204., floor(vQual / 5.) * 182., 200., 182.)
      #define NOME vec4(mod(vQual, 2.) * 512., 364. + floor(vQual / 2.) * 72., 512., 72.)
      #define ASA vec2((mod(vQual, 2.) + vU.x) * .5, (240. - floor(vQual / 2.) * 60. + vU.y * 60.) / 1024.)
`;
export function materialCarro(tex, tinta = PINTURAS.casa, folha = null) {
  return new T.ShaderMaterial({
    uniforms: Object.assign({}, U, { uDecal: { value: tex }, uGira: { value: 0 }, uTrava: { value: 0 }, uLuzes: { value: 0 }, uAltura: U.uCarroY, uAlfa: { value: 1 }, uLetra: { value: folha || letra() }, uBase: { value: linear(tinta.base) }, uClara: { value: linear(tinta.clara) }, uViva: { value: linear(tinta.viva) }, uCorB: { value: um(tinta.base) }, uCorC: { value: um(tinta.clara) }, uCorV: { value: um(tinta.viva) } }),
    vertexShader: folha ? VERTICES : /* glsl */`uniform sampler2D uSombra; uniform vec4 uSombraT; uniform vec3 uCorB, uCorC, uCorV; attribute vec4 aCor; attribute vec2 aUv; varying vec3 vP, vN, vL, vC; varying vec2 vU; varying float vS; flat varying float vM;
      void main() { ${TROCA("uCorB", "uCorC", "uCorV")} vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vL = position; vN = mat3(modelMatrix) * normal; vC = cor; vM = aCor.a * 255.; vU = aUv; vec2 q = (p.xz - uSombraT.xy) * uSombraT.zw; vS = texture2D(uSombra, q).r; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: LUZ + (folha ? VARIOS : UM) + /* glsl */`uniform sampler2D uDecal, uLetra; varying vec3 vP, vN, vL, vC; varying vec2 vU; varying float vS; flat varying float vM;
      float azul(vec2 p) { /* azulejo: flor de quatro pétalas, cantos e a junta */
        vec2 f = fract(p) - .5, a = abs(f); float r = length(f), t = atan(f.y, f.x), w = fwidth(p.x) + fwidth(p.y) + 1e-3, pet = .3 + .12 * cos(t * 4.), l = smoothstep(w, -w, abs(r - pet) - .028); l = max(l, smoothstep(w, -w, r - .085)); vec2 k = .5 - a; float c = length(k); l = max(l, smoothstep(w, -w, abs(c - .2) - .026)); l = max(l, smoothstep(w, -w, c - .08)); return mix(l, .32, smoothstep(.25, .7, w)); }
      float uSelo; float ate(float x, float a) { return clamp((x - a) / (fwidth(x) + 1e-4) + .5, 0., 1.); } /* 0 antes de a, 1 depois, com a beira de um píxel */
      float faixa2(float x, float a, float b) { return ate(x, a) * (1. - ate(x, b)); }
      vec3 selo(vec3 c, vec3 p, vec2 q, vec4 r, vec3 tinta) { /* q: 0 a 1 dentro do selo; r: onde está na folha, em píxeis */
        vec2 u = vec2(r.x + q.x * r.z, FOLHA - r.y - q.y * r.w) / vec2(1024., FOLHA); float n = log2(max(length(dFdx(p)), length(dFdy(p))) * r.w / max(.02, uSelo) + 1e-3);
        vec3 m = textureLod(uLetra, u, max(n - .4, 0.)).rgb * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.); c = mix(c, vec3(.96, .93, .84), m.g); c = mix(c, vec3(.54, .06, .026), m.b); return mix(c, tinta, m.r);
      }
      vec3 pintura(vec3 p) { /* a pintura da equipa: azul de azulejo, setas creme e amarelas, a senha n.º 1 e o nome nos flancos */
        float l = abs(p.z), sd = p.z < 0. ? -1. : 1.; vec3 c = uBase, creme = uClara, tinta = vec3(.006, .011, .04);
        if (l > .9 && p.x > 1.9) { /* lados da asa da frente */ float d = p.y - .13 - (2.6 - p.x) * .22; c = mix(uBase, creme, ate(d, .0)); return mix(c, uViva, ate(d, .018)); }
        if (l > .43 && p.x < -1.93) { /* lados da asa de trás */ float d = p.x * .5 + p.y; c = mix(vec3(.012), creme, ate(d, -.62)); c = mix(c, uBase, ate(d, -.6)); uSelo = .3; vec2 q = vec2((p.x + 2.22) * sd, p.y - .76); return selo(c, p, vec2(q.x / .33 + .5, .5 - q.y / .3), SENHA, tinta); }
        if (l > .69 && p.x > .4 && p.y < .45) return mix(uBase, uViva, ate(p.y, .325)); /* pranchas */
        if (p.x > .56) { /* bico: ponta amarela em seta, risca creme ao longo do chassis e a senha em cima */
          float o = p.x + l * 1.15; float h = p.y - mix(.545, .3, clamp((p.x - .8) / 1.6, 0., 1.)); c = mix(c, creme, faixa2(h, -.016, .016) * ate(-p.x, -2.42)); c = mix(c, creme, ate(o, 2.56)); c = mix(c, uViva, ate(o, 2.62));
          if (p.y > .5 && p.x > .78) { /* por cima do chassis, para quem vai no halo: a senha, esticada por se ver de raspão, entre duas riscas que apontam em frente */
            float w = l - .185 + (p.x - .78) * .052; c = mix(c, creme, faixa2(w, -.012, .0) * ate(p.x, .8)); c = mix(c, uViva, faixa2(w, -.032, -.02) * ate(p.x, .8));
            uSelo = .4; if (p.x > 1.24 && p.x < 1.74) return selo(c, p, vec2(p.z / .2 + .5, .5 - (p.x - 1.49) / .44), SENHA, tinta);
          }
          uSelo = .27; vec2 q = vec2(-p.z, p.x - 2.13); return p.x > 1.95 && p.x < 2.32 ? selo(c, p, vec2(q.x / .297 + .5, .5 + q.y / .27), SENHA, tinta) : c;
        }
        float o = p.x + 2.1 * (l - .25), tr = ate(-o, .27); vec3 fundo = mix(uBase * .5, uBase * 1.45 + .012, azul(vU * 5.2) * .8); /* atrás das setas, azulejo azul sobre azul */
        if (l < .3 && p.x < -.38) tr = 1.;
        c = mix(c, fundo, tr); if (l > .24) { c = mix(c, creme, faixa2(o, -.17, 0.)); c = mix(c, uViva, faixa2(o, -.27, -.2)); }
        if (l > .3) { /* flancos: o nome, e em baixo o risco vermelho antes do carbono */
          float b = p.y - .2 - max(0., p.x + .1) * .32; c = mix(c, vec3(.54, .06, .026), ate(-b, -.022)); c = mix(c, vec3(.012), ate(-b, 0.)); uSelo = .165; float x = p.x + .33; vec2 q = vec2(x * sd, p.y - .462 - x * .125);
          return l > .5 ? selo(c, p, vec2(q.x / 1.0 + .5, .5 - q.y / .165), NOME, creme) : c;
        }
        if (p.x < -.38) { /* tampa do motor: tomada de ar amarela, senha grande e a ponta da barbatana */
          float d = p.x - p.y * .5; c = mix(c, creme, ate(d, -1.08)); c = mix(c, uViva, ate(d, -1.045)); c = mix(c, creme, ate(-p.x - p.y * .55, 1.27)); c = mix(c, uViva, ate(-p.x - p.y * .55, 1.3));
          uSelo = .33; vec2 q = vec2((p.x + 1.2) * sd, p.y - .7); return selo(c, p, vec2(q.x / .363 + .5, .5 - q.y / .33), SENHA, tinta);
        }
        return c;
      }
      void main() {
        int m = int(vM + .5); vec3 c = clara(vC), N = normalize(vN), V = normalize(vP - cameraPosition), e = vec3(0.); float bri = .9, dur = 300., f0 = .045, esp = 1.;
        if (m == ${PINTURA} || m == ${FLANCO}) c = pintura(vL);
        else if (m == ${AZULEJO}) c = mix(c, vec3(.78, .8, .84), azul(vU * 5.2) * .9);
        else if (m == ${LETRA}) { c = mix(uViva, vec3(.006, .011, .04), texture2D(uLetra, ASA).r); e = c * .3; }
        else if (m == ${CARBONO}) { bri = .35; dur = 60.; vec2 q = vU * 90.; c *= .8 + .4 * step(.5, fract((floor(q.x) + floor(q.y)) * .5)) * (1. - smoothstep(.2, .7, fwidth(q.x))); }
        else if (m == ${BORRACHA}) { bri = .12; dur = 9.; esp = .25; c *= .8 + .5 * texture2D(uRuido, vL.xy * 1.4).r; }
        else if (m == ${METAL}) { f0 = .5; dur = 70.; }
        else if (m == ${VIDRO}) { f0 = .55; c *= .3; if (vL.x > .45) { /* espelho: o que ficou para trás */ vec2 q = vec2(abs(vL.z) - .6, vL.y - .729); float est = smoothstep(.0, .004, -q.y) , b = step(abs(q.x), .012 - q.y * 2.6); f0 = 0.; bri = 0.; esp = 0.; c = vec3(0.); e = mix(ceu(normalize(vec3(V.x * -1., .05 + max(q.y, 0.) * 6., V.z))), mix(vec3(.12, .17, .05), vec3(.13), b) * (uCorSol * .6 + uCeu * .5), est) * .8; } }
        else if (m == ${TECIDO}) { bri = 0.; esp = 0.; c *= .82 + .36 * texture2D(uRuido, vU * 6.).r; }
        else if (m == ${LUZINHA}) { e = vec3(1., .05, .03) * (.12 + 3. * uLuzes); c *= .3; }
        else if (m == ${DECALQUE}) { e = clara(texture2D(uDecal, vU).rgb) * 1.5; c = vec3(.01); bri = .25; }
        else if (m == ${JANTE}) { float a = atan(vU.y, vU.x), r = length(vU), raio = smoothstep(-.15, .15, cos(a * 7.) - .2), q = mix(raio, .55, uGira); c = mix(vec3(.012), c * .42, q); c = mix(c, uClara, faixa2(r, .186, .2)); c = mix(c, uViva, faixa2(r, .172, .18)); e = vec3(1.6, .34, .04) * uTrava * (1. - q) * smoothstep(.2, .12, r); f0 = .2; }
        float so = 1. - vS, dif = max(dot(N, uSol), 0.) * so, y = clamp((vP.y - uAltura) * 1.6 + .25, .3, 1.); vec3 a = mix(uSolo * .55, uCeu, N.y * .5 + .5) * y; vec3 o = c * (uCorSol * dif + a) + e, R = reflect(V, N); float fr = f0 + (1. - f0) * pow(1. - max(dot(-V, N), 0.), 5.);
        vec3 amb = mix(vec3(.1, .1, .105) * (uCorSol * .5 * so + uCeu * .6), ceu(normalize(vec3(R.x, max(R.y, .02), R.z))), smoothstep(-.06, .1, R.y)); o += (amb * fr * bri * y + uCorSol * pow(max(dot(R, uSol), 0.), dur) * so * bri * (dur > 200. ? 1.6 : .4)) * esp;
        gl_FragColor = vec4(fim(neblina(o, vP)), uAlfa);
      }`
  });
}
/* O fantasma: o mesmo carro numa só cor, meio transparente (por amostras, para as peças não se verem umas através das outras), que se apaga ao pé da câmara. */
const materialFantasma = cor => new T.ShaderMaterial({
  uniforms: Object.assign({}, U, { uCor: { value: new T.Vector3(...cor) }, uForca: { value: 1 } }), alphaToCoverage: true,
  vertexShader: `attribute vec4 aCor; varying vec3 vP, vN; varying float vC; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * normal; ${TROCA(...["base", "clara", "viva"].map(k => "vec3(" + PINTURAS.casa[k].map(v => (v / 255).toFixed(8)).join() + ")"))} vC = dot(cor, vec3(.33)); gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: LUZ + `uniform vec3 uCor; uniform float uForca; varying vec3 vP, vN; varying float vC; void main() { vec3 V = normalize(vP - cameraPosition), N = normalize(vN); float f = pow(1. - abs(dot(V, N)), 2.), l = distance(vP, cameraPosition), a = mix(.58, 1., f) * smoothstep(3.5, 9., l) * uForca; if (a < .1) discard; vec3 c = uCor * uCor * (.22 + .5 * vC + f * 1.5) * (uCorSol * .3 * max(dot(N, uSol), 0.) + uCeu * .8 + .25); gl_FragColor = vec4(fim(neblina(c, vP)), a); }`
});

/* ---------- O carro inteiro numa só malha, para os adversários ----------
   A peça a que cada ponto pertence vai com o material (material + 16 × peça). */
export function inteiro(q) {
  const F = corpo(MARCAS, q), rf = roda(.3, MARCAS, q), rt = roda(.4, MARCAS, q), l = [[F.frente, 0, 0, 0, 0, 1], [F.tras, 0, 0, 0, 0, 1], [F.pilar, 0, 0, 0, 0, 1], [piloto(MARCAS, q), 0, 0, 0, 0, 1], [F.abreF, 1, EF[0], EF[1], 0, 1], [F.abreT, 2, ET[0], ET[1], 0, 1], [rf, 3, EIXO, RODA, .83, 1], [rf, 4, EIXO, RODA, -.83, -1], [rt, 5, -EIXO, RODA, .79, 1], [rt, 5, -EIXO, RODA, -.79, -1]];
  let nv = 0, ni = 0; for (const [g] of l) { nv += g.attributes.position.count; ni += g.index.count; }
  const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), u = new Float32Array(nv * 2), i = new Uint16Array(ni); let v = 0, k = 0;
  for (const [g, peca, x, y, z, s] of l) { /* s: −1 nas rodas da esquerda, que são as da direita de costas */
    const a = g.attributes, P = a.position.array, N = a.normal.array, I = g.index.array; for (let j = 0; j < I.length; j++) i[k++] = I[j] + v; u.set(a.aUv.array, v * 2); c.set(a.aCor.array, v * 4);
    for (let j = 0; j < a.position.count; j++, v++) { p[v * 3] = P[j * 3] * s + x; p[v * 3 + 1] = P[j * 3 + 1] + y; p[v * 3 + 2] = P[j * 3 + 2] * s + z; n[v * 4] = N[j * 4] * s; n[v * 4 + 1] = N[j * 4 + 1]; n[v * 4 + 2] = N[j * 4 + 2] * s; c[v * 4 + 3] += 16 * peca; }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("normal", new T.BufferAttribute(n, 4, true)); g.setAttribute("aCor", new T.BufferAttribute(c, 4, true)); g.setAttribute("aUv", new T.BufferAttribute(u, 2)); g.setIndex(new T.BufferAttribute(i, 1)); return g;
}

/* ---------- Montagem ---------- */
let formas = null;
const tudo = () => formas || (formas = Object.assign(corpo(MARCAS), { piloto: piloto(MARCAS), rf: roda(.3, MARCAS), rt: roda(.4, MARCAS), volante: volante(MARCAS), braco: braco(MARCAS) }));
export function carro(o = {}) {
  const F = tudo(), g = new T.Group(), corpoG = new T.Group(), mat = o.fantasma ? materialFantasma(o.fantasma) : materialCarro(o.painel), matR = o.fantasma ? mat : materialCarro(null); g.add(corpoG);
  const frente = new T.Mesh(F.frente, mat), tras = new T.Mesh(F.tras, mat), pil = new T.Mesh(F.piloto, mat), pilar = new T.Mesh(F.pilar, mat), abreF = new T.Mesh(F.abreF, mat), abreT = new T.Mesh(F.abreT, mat); abreF.position.set(EF[0], EF[1], 0); abreT.position.set(ET[0], ET[1], 0); corpoG.add(frente, tras, pil, pilar, abreF, abreT); let vol = null, matP = null; const bracos = [];
  if (!o.fantasma) { vol = new T.Group(); vol.v = new T.Mesh(F.volante, mat); vol.add(vol.v); vol.position.set(.335, .63, 0); vol.rotation.z = -.34; corpoG.add(vol); for (const s of [-1, 1]) { const m = new T.Mesh(F.braco, mat); m.lado = s; corpoG.add(m); bracos.push(m); } matP = materialCarro(o.painel); matP.transparent = true; matP.uniforms.uAlfa.value = .38; for (const m of [matR, matP]) for (const k of ["uLetra", "uBase", "uClara", "uViva", "uCorB", "uCorC", "uCorV"]) m.uniforms[k] = mat.uniforms[k]; }
  const rodas = [[EIXO, .83, 0, F.rf], [EIXO, -.83, 1, F.rf], [-EIXO, .79, 0, F.rt], [-EIXO, -.79, 1, F.rt]].map(([x, z, e, geo], j) => { const eixo = new T.Group(), r = new T.Mesh(geo, matR); eixo.position.set(x, RODA, z); if (e) eixo.rotation.y = Math.PI; eixo.add(r); g.add(eixo); return { eixo, r, frente: j < 2, sinal: e ? 1 : -1, base: e ? Math.PI : 0 }; });
  let ang = 0; const mao = new T.Vector3(), dir = new T.Vector3(), eixoX = new T.Vector3(-1, 0, 0), cz = Math.cos(-.34), sz = Math.sin(-.34);
  /* O volante roda, as mãos vão com ele e os braços esticam-se até aos cotovelos */
  const vira = a => { vol.v.rotation.x = a; const c = Math.cos(a), s = Math.sin(a); for (const b of bracos) { const y = -.004 * c - .153 * b.lado * s, z = -.004 * s + .153 * b.lado * c, x = -.07; mao.set(vol.position.x + x * cz - y * sz, vol.position.y + x * sz + y * cz, z); dir.set(-.22, .43, .3 * b.lado).sub(mao); const l = dir.length(); b.position.copy(mao); b.scale.set(l, 1, 1); b.quaternion.setFromUnitVectors(eixoX, dir.normalize()); } };
  /* Na cabina esconde-se o que está atrás dos olhos; o pilar do halo fica transparente, como o vemos com os dois olhos, e na câmara do halo não se vê. */
  const cabina = (sim, halo) => { pilar.visible = !halo; pil.visible = !sim; tras.visible = true; vol.visible = sim; for (const b of bracos) b.visible = sim; pilar.material = sim ? matP : mat; };
  if (!o.fantasma) { vira(0); cabina(false); }
  /* Outra pintura (uma equipa de rivais.js, com o nome de quem conduz em curto), ou a da casa. */
  const pinta = q => { const u = mat.uniforms, t = q || PINTURAS.casa, antes = u.uLetra.value; u.uLetra.value = letra(q); if (antes !== letras) antes.dispose(); for (const [k, c] of [["B", t.base], ["C", t.clara], ["V", t.viva]]) { u["uCor" + k].value = um(c); u[{ B: "uBase", C: "uClara", V: "uViva" }[k]].value = linear(c); } };
  return { g, corpo: corpoG, frente, tras, piloto: pil, rodas, mat, matR, vira, cabina, pinta,
    /* roda: metros andados; rodasA: ângulo das rodas da frente (direita positiva); adorna: rolar e mergulhar */
    /* abre: 0 asas fechadas, 1 abertas (as lâminas deitam-se ao vento e deixam passar o ar) */
    asas(abre) { abreT.rotation.z = .84 * abre; abreF.rotation.z = .34 * abre; },
    move(metros, rodasA, rola, mergulha, v, trava) { ang = (ang + metros / RODA) % (Math.PI * 2); for (const q of rodas) { q.r.rotation.z = ang * q.sinal; if (q.frente) q.eixo.rotation.y = q.base - rodasA; } corpoG.rotation.x = rola; corpoG.rotation.z = mergulha; if (!o.fantasma) { matR.uniforms.uGira.value = Math.min(1, v / 26); matR.uniforms.uTrava.value += ((trava > .3 && v > 14 ? 1 : 0) - matR.uniforms.uTrava.value) * .06; } } };
}
