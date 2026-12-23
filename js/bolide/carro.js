/* Bólide — o carro: um monolugar feito de raiz, com azulejo nos flancos. Também serve de fantasma e de cabina.
   Referencial do carro: x para a frente, y para cima, z para a direita; a origem está no chão, a meio dos eixos. */
import * as T from "../vendor/three.js";
import { U, LUZ } from "./luz.js";

const TINTA = 0, CARBONO = 1, BORRACHA = 2, METAL = 3, VIDRO = 4, LUZINHA = 5, AZULEJO = 6, TECIDO = 7, DECALQUE = 8, JANTE = 9, PINTURA = 10, LETRA = 11, FLANCO = 12;
export const PINTURAS = { casa: { base: [22, 66, 158], clara: [240, 238, 230], viva: [240, 178, 40] } };
const preto = [22, 22, 25], fosco = [13, 13, 15], cinza = [120, 124, 130];
export const EIXO = 1.72, RODA = .36;

class Peca {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  v(p, n, c, m, u = 0, w = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.c.push(c[0], c[1], c[2], m); this.u.push(u, w); return this.p.length / 3 - 1; }
  /* Uma malha de linhas × colunas de pontos, com normais suaves; cor e material fixos ou por ponto. fecha: as colunas dão a volta. */
  malha(g, cor, m, o = {}) {
    const L = g.length, C = g[0].length, k = this.p.length / 3, fecha = o.fecha, P = (a, b) => g[Math.min(L - 1, Math.max(0, a))][fecha ? (b + C) % C : Math.min(C - 1, Math.max(0, b))];
    for (let a = 0; a < L; a++) for (let b = 0; b < C; b++) {
      const e = P(a + 1, b), f = P(a - 1, b), r = P(a, b + 1), l = P(a, b - 1), x1 = e[0] - f[0], y1 = e[1] - f[1], z1 = e[2] - f[2], x2 = r[0] - l[0], y2 = r[1] - l[1], z2 = r[2] - l[2]; let n = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; const q = Math.hypot(...n) || 1, s = o.vira ? -1 : 1; n = n.map(t => t / q * s);
      const p = P(a, b), c = typeof cor === "function" ? cor(p, n, a, b) : cor, uv = o.uv ? o.uv(p, a, b) : [p[0], p[1]]; this.v(p, n, c, c.m === undefined ? m : c.m, uv[0], uv[1]);
    }
    for (let a = 0; a < L - 1; a++) for (let b = 0; b < (fecha ? C : C - 1); b++) { if (o.fura && o.fura(a, b)) continue; const q = k + a * C + b, r = k + a * C + (b + 1) % C, s = q + C, t = r + C; if (o.vira) this.i.push(q, r, t, q, t, s); else this.i.push(q, s, t, q, t, r); }
    return this;
  }
  /* Uma casca de secções ao longo de x: { x, y, z, a: meia largura, s: para cima, d: para baixo, e: quanto é quadrada, u: quanto recolhe por baixo } */
  casca(secs, N, cor, m, o = {}) {
    const anel = q => { const r = []; for (let j = 0; j < N; j++) { const t = j / N * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), e = 2 / q.e, sg = v => v < 0 ? -1 : 1; const w = q.a * sg(c) * Math.pow(Math.abs(c), e), b = s < 0 ? Math.pow(-s, e) : 0; r.push([q.x, q.y + (s > 0 ? q.s : q.d) * sg(s) * Math.pow(Math.abs(s), e), (q.z || 0) + w - (q.u && w > 0 ? q.u * b * w / q.a : 0)]); } return r; };
    const g = secs.map(anel); if (o.tampa !== false) { const p = q => { const c = [q.x, q.y, q.z || 0]; return Array.from({ length: N }, () => c.slice()); }; g.unshift(p(secs[0])); g.push(p(secs[secs.length - 1])); }
    return this.malha(g, cor, m, Object.assign({ fecha: true, vira: secs[0].x > secs[secs.length - 1].x }, o));
  }
  tubo(pts, r, cor, m, N = 7, achata = 1, liga = false) {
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
    const k = this.p.length / 3, N = pts.length; for (const s of [1, -1]) for (const p of pts) this.v([p[0], p[1], (p[2] === undefined ? z : p[2]) + s * g / 2], [0, 0, s], cor, m, p[0], p[1]);
    for (let j = 1; j < N - 1; j++) { this.i.push(k, k + j + 1, k + j, k + N, k + N + j, k + N + j + 1); }
    let ar = 0; for (let j = 0; j < N; j++) { const a = pts[j], b = pts[(j + 1) % N]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar > 0) { const f = this.i.length - 6 * (N - 2); for (let j = f; j < this.i.length; j += 3) { const t = this.i[j + 1]; this.i[j + 1] = this.i[j + 2]; this.i[j + 2] = t; } }
    for (let j = 0; j < N; j++) { const a = pts[j], b = pts[(j + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = [(b[1] - a[1]) / l * Math.sign(ar), -(b[0] - a[0]) / l * Math.sign(ar), 0], za = a[2] === undefined ? z : a[2], zb = b[2] === undefined ? z : b[2], e = [this.v([a[0], a[1], za + g / 2], q, cor, m), this.v([b[0], b[1], zb + g / 2], q, cor, m), this.v([b[0], b[1], zb - g / 2], q, cor, m), this.v([a[0], a[1], za - g / 2], q, cor, m)]; if (ar > 0) this.i.push(e[0], e[2], e[1], e[0], e[3], e[2]); else this.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); }
    return this;
  }
  bloco(x0, x1, y0, y1, z0, z1, cor, m, uv) {
    const F = [[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]]];
    for (const f of F) { const k = [0, 1, 2, 3].map(j => this.v(f[j], f[4], cor, m, uv ? [uv[0], uv[2], uv[2], uv[0]][j] : f[j][0], uv ? [uv[1], uv[1], uv[3], uv[3]][j] : f[j][1])); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); } return this;
  }
  /* Torno à volta de z: perfil [raio, z, cor, material] */
  torno(perfil, N) { return this.malha(perfil.map(q => Array.from({ length: N }, (_, j) => { const a = j / N * 2 * Math.PI; return [q[0] * Math.cos(a), q[0] * Math.sin(a), q[1]]; })), (p, n, a) => Object.assign(perfil[a][2].slice(), { m: perfil[a][3] }), 0, { fecha: true, vira: true, uv: p => [p[0], p[1]] }); }
  /* Repete em espelho (z → −z) tudo o que se juntou desde a marca */
  marca() { return [this.p.length / 3, this.i.length]; }
  espelha([v0, i0]) { const v1 = this.p.length / 3, i1 = this.i.length, k = v1 - v0; for (let j = v0; j < v1; j++) { this.p.push(this.p[j * 3], this.p[j * 3 + 1], -this.p[j * 3 + 2]); this.n.push(this.n[j * 4], this.n[j * 4 + 1], -this.n[j * 4 + 2], 0); this.c.push(...this.c.slice(j * 4, j * 4 + 4)); this.u.push(this.u[j * 2], this.u[j * 2 + 1]); } for (let j = i0; j < i1; j += 3) this.i.push(this.i[j] + k, this.i[j + 2] + k, this.i[j + 1] + k); return this; }
  geo() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new T.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute("aCor", new T.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute("aUv", new T.BufferAttribute(new Float32Array(this.u), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(this.i), 1)); return g; }
}

/* ---------- As formas ---------- */
const mist = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function corpo(tinta) {
  const f = new Peca(), t = new Peca(), { base, clara, viva } = tinta, S = (x, y, a, s, d, e, z, u) => ({ x, y, a, s, d, e, z, u });
  const pele = p => Object.assign((p[1] < .1 + (p[0] > 1.6 ? 0 : .06) ? preto : base).slice(), { m: p[1] < .1 + (p[0] > 1.6 ? 0 : .06) ? CARBONO : PINTURA });
  const secs = [S(2.76, .175, .05, .022, .022, 2), S(2.7, .178, .088, .04, .036, 2.3), S(2.5, .2, .115, .058, .05, 2.6), S(2.2, .262, .135, .078, .07, 2.8), S(1.8, .35, .158, .1, .105, 3), S(1.4, .425, .19, .125, .16, 3.2), S(1.0, .48, .238, .148, .24, 3.4), S(.74, .5, .272, .162, .3, 3.6), S(.56, .5, .296, .163, .32, 3.7), S(.4, .49, .316, .16, .33, 3.8), S(.2, .48, .334, .158, .34, 3.9), S(0, .475, .342, .158, .35, 3.9), S(-.2, .47, .342, .165, .36, 3.8), S(-.4, .47, .33, .185, .37, 3.6)];
  const N = 36, fura = (a, b) => a >= 9 && a <= 13 && b >= 5 && b <= 12; /* a boca da cabina */
  f.casca(secs, N, pele, TINTA, { fura, uv: p => [p[0], p[2]] });
  /* rebordo da cabina, almofadado */
  const anel = (q, j) => { const an = j / N * 2 * Math.PI, c = Math.cos(an), s = Math.sin(an), e = 2 / q.e; return [q.x, q.y + q.s * Math.pow(s, e) + .006, Math.sign(c) * q.a * Math.pow(Math.abs(c), e)]; }, bordo = []; for (let k = 13; k >= 8; k--) bordo.push(anel(secs[k], 5)); for (let j = 6; j <= 12; j++) bordo.push(anel(secs[8], j)); for (let k = 8; k <= 13; k++) bordo.push(anel(secs[k], 13)); f.tubo(bordo, .024, fosco, TECIDO, 7);
  /* por dentro: um poço escuro */
  f.malha([.58, .3, 0, -.42].map(x => [[x, .635, -.268], [x, .34, -.25], [x, .3, 0], [x, .34, .25], [x, .635, .268]]), fosco, TECIDO, { vira: true }); f.bloco(.56, .6, .3, .64, -.27, .27, fosco, TECIDO);
  /* halo */
  const H = [[-.62, .7, .285], [-.45, .79, .295], [-.2, .868, .292], [.05, .898, .262], [.27, .905, .2], [.42, .9, .11], [.475, .897, 0]], halo = H.concat(H.slice(0, -1).reverse().map(q => [q[0], q[1], -q[2]])); f.tubo(halo, .024, base, TINTA, 10, .85); const pil = new Peca(); pil.tubo([[.72, .63, 0], [.64, .74, 0], [.555, .84, 0], [.475, .893, 0]], [.028, .019, .017, .022], base, TINTA, 9, 1);
  /* espelhos */
  let k = f.marca(); f.casca([S(.62, .725, .05, .02, .02, 2.4, .6), S(.58, .725, .1, .036, .034, 2.8, .6), S(.52, .725, .112, .042, .04, 3, .6), S(.5, .725, .11, .041, .039, 3, .6)], 14, viva, TINTA, {}); f.bloco(.494, .499, .691, .76, .5, .7, [140, 160, 180], VIDRO); f.tubo([[.56, .69, .6], [.6, .6, .5], [.64, .55, .3]], .01, preto, CARBONO, 5); f.espelha(k);
  /* suspensão da frente: triângulos, tirante e direção */
  k = f.marca(); for (const [a, b, r] of [[[1.98, .47, .13], [EIXO + .04, .46, .66], .013], [[1.42, .5, .17], [EIXO - .03, .46, .66], .013], [[2.02, .27, .11], [EIXO + .05, .22, .66], .014], [[1.4, .27, .17], [EIXO - .04, .22, .66], .014], [[1.62, .52, .17], [EIXO, .24, .64], .011], [[1.86, .4, .15], [EIXO + .13, .4, .66], .01]]) f.tubo([a, b], r, preto, CARBONO, 6, 2.2); f.espelha(k);

  /* ---------- Asa da frente ---------- */
  k = f.marca(); [[.0, .235, .07, .05], [.215, .19, .098, .2], [.375, .15, .142, .4], [.49, .115, .2, .62]].forEach(([dx, c, y, inc], j) => { const cor = j === 0 ? preto : j === 3 ? viva : base; f.asa([0, .12, .3, .55, .8, .93].map(z => { const m = Math.max(0, z - .2) / .73, q = 1 - .12 * m; return { z, x: 2.88 - dx - .22 * m * m, y: y - (j ? .03 * (1 - m) : .0) + (z < .2 ? .012 : 0) + m * .012, c: c * q, i: inc * (.55 + .45 * m) }; }), cor, j === 0 ? CARBONO : TINTA, .1, .12); });
  f.chapa([[2.72, .035], [2.78, .12], [2.62, .29], [2.3, .335], [2.14, .3], [2.1, .035]], .945, .014, base, TINTA); f.chapa([[2.3, .26], [2.26, .29], [2.05, .31], [2.05, .285]], .945, .05, viva, TINTA); f.espelha(k); f.bloco(2.55, 2.62, .08, .18, -.115, -.1, preto, CARBONO); f.bloco(2.55, 2.62, .08, .18, .1, .115, preto, CARBONO);

  /* ---------- Atrás da cabina ---------- */
  const capa = p => Object.assign((p[0] < -2.1 ? preto : base).slice(), { m: p[0] < -2.1 ? CARBONO : PINTURA });
  t.casca([S(-.36, .56, .2, .08, .43, 2.6), S(-.42, .56, .235, .2, .43, 2.6), S(-.5, .56, .2, .37, .43, 2.4), S(-.56, .56, .165, .415, .43, 2.4), S(-.72, .55, .165, .41, .42, 2.2), S(-1.0, .53, .175, .37, .4, 2.1), S(-1.35, .48, .165, .29, .35, 2.1), S(-1.7, .43, .13, .2, .28, 2.1), S(-2.0, .4, .095, .12, .2, 2.2), S(-2.3, .37, .07, .07, .1, 2.6), S(-2.42, .36, .06, .055, .06, 3)], 30, capa, TINTA, { uv: p => [p[0], p[1] * 1.15] });
  t.casca([S(-.5, .865, .085, .06, .06, 2.4), S(-.492, .865, .083, .058, .058, 2.4)], 14, fosco, TECIDO, {}); t.casca([S(-.505, .72, .055, .035, .035, 2.4), S(-.497, .72, .053, .033, .033, 2.4)], 12, fosco, TECIDO, {}); /* tomadas de ar */
  t.chapa([[-1.0, .86], [-1.25, .8], [-2.02, .66], [-2.02, .5], [-1.7, .55]], 0, .012, base, TINTA); /* barbatana */
  /* flancos: boca larga à frente, a descer e a estreitar para trás */
  k = t.marca(); const flanco = p => Object.assign((p[1] < .1 ? preto : base).slice(), { m: p[1] < .1 ? CARBONO : FLANCO });
  t.casca([S(.44, .445, .2, .075, .07, 5, .5, 0), S(.38, .44, .226, .092, .11, 5, .505, .02), S(.24, .43, .25, .108, .2, 4.4, .515, .07), S(0, .41, .27, .118, .32, 4, .512, .13), S(-.35, .385, .28, .118, .325, 3.8, .5, .15), S(-.75, .345, .27, .112, .285, 3.4, .46, .13), S(-1.1, .295, .235, .1, .235, 3, .4, .1), S(-1.45, .24, .18, .085, .18, 2.8, .31, .06), S(-1.8, .185, .11, .06, .12, 2.6, .2, .02)], 32, flanco, TINTA, { uv: p => [p[0], p[1] + Math.abs(p[2]) * .8] });
  t.casca([S(.447, .447, .178, .056, .05, 5, .5), S(.438, .447, .176, .055, .049, 5, .5)], 16, fosco, TECIDO, {}); t.espelha(k);
  /* fundo, difusor e estrutura de trás */
  t.bloco(-1.8, .95, .045, .07, -.3, .3, fosco, CARBONO); k = t.marca(); t.malha([[1.0, .06, .3, .42], [.6, .055, .3, .7], [.2, .055, .3, .78], [-.9, .055, .3, .78], [-1.3, .055, .3, .66], [-1.8, .06, .25, .6], [-2.1, .14, .25, .58], [-2.32, .235, .25, .56]].map(q => [[q[0], q[1], 0], [q[0], q[1], q[2]], [q[0], q[1], q[3] - .03], [q[0], q[1] + .035, q[3]], [q[0], q[1] + .02, q[3] - .03], [q[0], q[1] + .02, 0]]), preto, CARBONO, { vira: true }); for (const z of [.13, .29, .45]) t.chapa([[-1.75, .05], [-1.8, .09], [-2.31, .24], [-2.25, .16]], z, .01, fosco, CARBONO); t.chapa([[-1.7, .05], [-1.75, .12], [-2.34, .3], [-2.34, .15]], .57, .012, preto, CARBONO); t.chapa([[1.02, .07], [.98, .24], [.5, .32], [.44, .07]], .37, .012, preto, CARBONO); t.chapa([[.86, .07], [.8, .2], [.42, .24], [.38, .07]], .6, .012, base, TINTA); t.espelha(k);
  /* suspensão de trás */
  k = t.marca(); for (const [a, b, r] of [[[-1.42, .5, .15], [-EIXO + .04, .47, .6], .014], [[-2.02, .47, .09], [-EIXO - .04, .47, .6], .014], [[-1.4, .25, .15], [-EIXO + .05, .22, .6], .015], [[-2.05, .26, .08], [-EIXO - .05, .22, .6], .015], [[-1.6, .56, .1], [-EIXO, .27, .58], .012]]) t.tubo([a, b], r, preto, CARBONO, 6, 2.2); t.tubo([[-EIXO, .35, .08], [-EIXO, .355, .6]], .026, cinza, METAL, 8); t.espelha(k);
  /* asa de trás, com a de baixo, os lados e a luz */
  const Z = [0, .2, .36, .46, .5]; k = t.marca(); t.asa(Z.map(z => ({ z, x: -2.02 + (z > .4 ? (.4 - z) * .5 : 0), y: .79 - z * z * .12, c: .3, i: .12 })), base, TINTA, .11, .13); t.asa([0, .2, .42, .49].map(z => ({ z, x: -2.12, y: .4, c: .2, i: .3 })), preto, CARBONO, .1, .12);
  t.chapa([[-1.98, .72], [-2.0, .9], [-2.06, .955], [-2.44, .965], [-2.47, .93], [-2.44, .6], [-2.36, .3], [-2.16, .3], [-2.12, .55]], .505, .016, base, TINTA); t.espelha(k); t.asa([-.5, -.36, -.2, 0, .2, .36, .5].map(z => ({ z, x: -2.27, y: .845 - z * z * .06, c: .2, i: .66 })), viva, TINTA, .1, .1, true); for (const z of [-.06, .06]) t.chapa([[-2.0, .44], [-2.04, .8], [-2.16, .8], [-2.22, .42]], z, .014, preto, CARBONO);
  t.tubo([[-2.18, .5, 0], [-2.36, .515, 0]], .045, cinza, METAL, 12); t.tubo([[-2.35, .515, 0], [-2.33, .515, 0]], .036, fosco, TECIDO, 10); t.bloco(-2.455, -2.425, .3, .42, -.05, .05, [255, 30, 20], LUZINHA); k = t.marca(); t.bloco(-2.478, -2.468, .64, .86, .498, .512, [255, 30, 20], LUZINHA); t.espelha(k);
  return { frente: f.geo(), tras: t.geo(), pilar: pil.geo() };
}
/* O piloto: só o capacete e os ombros */
function piloto(tinta) {
  const g = new Peca(), S = (x, y, a, s, d, e) => ({ x, y, a, s, d, e }), cor = p => p[0] > .06 && p[1] > .7 && p[1] < .775 ? Object.assign([16, 18, 26], { m: VIDRO }) : p[1] > .82 ? tinta.viva : Math.abs(p[1] - .8) < .02 ? tinta.clara : tinta.base;
  g.casca([.155, .14, .1, .05, 0, -.05, -.09, -.12, -.13].map(x => { const r = Math.sqrt(Math.max(0, 1 - (x - .012) * (x - .012) / .0208)); return S(x - .1, .735, .118 * r + .003, .132 * r + .003, .125 * r + .003, 2.2); }), 22, p => cor([p[0] + .1, p[1], p[2]]), TINTA, {}); g.casca([S(.02, .5, .15, .09, .1, 2.5), S(-.12, .53, .24, .1, .15, 2.6), S(-.3, .53, .24, .1, .15, 2.6)], 16, tinta.clara, TECIDO, {}); return g.geo();
}
/* Uma roda, com o lado de fora em +z */
function roda(larg, tinta) {
  const g = new Peca(), R = RODA, h = larg / 2, b = [16, 16, 18], f = [230, 190, 40], P = [[.06, -h * .7, fosco, METAL], [.2, -h * .75, fosco, METAL], [.225, -h * .96, b, BORRACHA], [.3, -h, b, BORRACHA], [.345, -h * .93, b, BORRACHA], [R - .003, -h * .76, b, BORRACHA], [R, -h * .4, b, BORRACHA], [R, h * .4, b, BORRACHA], [R - .003, h * .76, b, BORRACHA], [.345, h * .93, b, BORRACHA], [.322, h * .985, b, BORRACHA], [.318, h * .99, f, BORRACHA], [.3, h, f, BORRACHA], [.296, h, b, BORRACHA], [.236, h * .97, b, BORRACHA], [.232, h * .93, [170, 172, 176], METAL], [.224, h * .9, [170, 172, 176], METAL], [.22, h * .8, tinta.base, JANTE], [.05, h * .72, tinta.base, JANTE], [.045, h * .8, tinta.viva, METAL], [0, h * .8, tinta.viva, METAL]];
  return g.torno(P, 30).geo();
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
const braco = tinta => new Peca().casca([[0, .036], [-.0495, .037], [-.0505, .041], [-.1045, .0425], [-.1055, .038], [-.3, .043], [-.5, .046], [-1, .058]].map(([x, r]) => ({ x, y: 0, z: 0, a: r, s: r, d: r, e: 2 })), 14, p => p[0] > -.05 ? [46, 56, 84] : p[0] > -.105 ? tinta.viva : tinta.base, TECIDO, {}).geo();

/* ---------- O material ---------- */
let letras = null;
function letra() { /* o nome da casa, na asa de trás */
  if (letras) return letras; const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = 512; c.height = 96; x.fillStyle = "rgb(240,178,40)"; x.fillRect(0, 0, 512, 96); x.fillStyle = "#101B36"; x.textAlign = "center"; x.textBaseline = "middle"; let t = 62; x.font = t + "px Cartaz, Georgia, serif"; while (x.measureText("SALA DE ESPERA").width > 440 && t > 20) x.font = --t + "px Cartaz, Georgia, serif"; x.fillText("SALA DE ESPERA", 256, 52);
  letras = new T.CanvasTexture(c); letras.minFilter = T.LinearMipmapLinearFilter; letras.anisotropy = 4; return letras;
}
const linear = c => new T.Vector3(...c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }));
export function materialCarro(tex, tinta = PINTURAS.casa) {
  return new T.ShaderMaterial({
    uniforms: Object.assign({}, U, { uDecal: { value: tex }, uGira: { value: 0 }, uTrava: { value: 0 }, uLuzes: { value: 0 }, uAltura: U.uCarroY, uAlfa: { value: 1 }, uLetra: { value: letra() }, uBase: { value: linear(tinta.base) }, uClara: { value: linear(tinta.clara) }, uViva: { value: linear(tinta.viva) } }),
    vertexShader: /* glsl */`uniform sampler2D uSombra; uniform vec4 uSombraT; attribute vec4 aCor; attribute vec2 aUv; varying vec3 vP, vN, vL, vC; varying vec2 vU; varying float vS; flat varying float vM;
      void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vL = position; vN = mat3(modelMatrix) * normal; vC = aCor.rgb; vM = aCor.a * 255.; vU = aUv; vec2 q = (p.xz - uSombraT.xy) * uSombraT.zw; vS = texture2D(uSombra, q).r; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: LUZ + /* glsl */`uniform sampler2D uDecal, uLetra; uniform vec3 uBase, uClara, uViva; uniform float uGira, uTrava, uLuzes, uAltura, uAlfa; varying vec3 vP, vN, vL, vC; varying vec2 vU; varying float vS; flat varying float vM;
      float azul(vec2 p) { /* azulejo: flor de quatro pétalas, cantos e a junta */
        vec2 f = fract(p) - .5, a = abs(f); float r = length(f), t = atan(f.y, f.x), w = fwidth(p.x) + fwidth(p.y) + 1e-3, pet = .3 + .12 * cos(t * 4.), l = smoothstep(w, -w, abs(r - pet) - .028); l = max(l, smoothstep(w, -w, r - .085)); vec2 k = .5 - a; float c = length(k); l = max(l, smoothstep(w, -w, abs(c - .2) - .026)); l = max(l, smoothstep(w, -w, c - .08)); return mix(l, .32, smoothstep(.25, .7, w)); }
      float ate(float x, float a) { return clamp((x - a) / (fwidth(x) + 1e-4) + .5, 0., 1.); } /* 0 antes de a, 1 depois, com a beira de um píxel */
      vec3 pintura(vec3 p) { /* a pintura do carro, por zonas: bico amarelo, riscas em seta, flancos de azulejo com o lábio branco */
        vec3 c = uBase; float l = abs(p.z), o = p.x - l * 1.6;
        if (p.x > .9) { c = mix(c, uViva, ate(o, 1.3)); c = mix(c, uClara, ate(o, 1.39)); c = mix(c, uBase, ate(o, 1.84)); return mix(c, uViva, ate(p.x, 2.44)); }
        if (p.x < -.4) { float d = p.x + p.y * .55; vec3 a = mix(uBase, vec3(.78, .8, .84), azul(vU * 5.2) * .92); c = mix(a, uClara, ate(d, -.36)); c = mix(c, uViva, ate(d, -.3)); return mix(c, uBase, ate(-p.y, -.58) * ate(p.x, -.62)); }
        return c;
      }
      void main() {
        int m = int(vM + .5); vec3 c = clara(vC), N = normalize(vN), V = normalize(vP - cameraPosition), e = vec3(0.); float bri = .9, dur = 300., f0 = .045, esp = 1.;
        if (m == ${PINTURA}) c = pintura(vL);
        else if (m == ${FLANCO}) c = mix(mix(mix(uBase, vec3(.78, .8, .84), azul(vU * 5.2) * .92), uViva, ate(vL.x, .2)), uClara, ate(vL.x, .235));
        else if (m == ${AZULEJO}) c = mix(c, vec3(.78, .8, .84), azul(vU * 5.2) * .9);
        else if (m == ${LETRA}) { c = clara(texture2D(uLetra, vU).rgb); e = c * .22; }
        else if (m == ${CARBONO}) { bri = .35; dur = 60.; vec2 q = vU * 90.; c *= .8 + .4 * step(.5, fract((floor(q.x) + floor(q.y)) * .5)) * (1. - smoothstep(.2, .7, fwidth(q.x))); }
        else if (m == ${BORRACHA}) { bri = .12; dur = 9.; esp = .25; c *= .8 + .5 * texture2D(uRuido, vL.xy * 1.4).r; }
        else if (m == ${METAL}) { f0 = .5; dur = 70.; }
        else if (m == ${VIDRO}) { f0 = .55; c *= .3; if (vL.x > .45) { /* espelho: o que ficou para trás */ vec2 q = vec2(abs(vL.z) - .6, vL.y - .729); float est = smoothstep(.0, .004, -q.y) , b = step(abs(q.x), .012 - q.y * 2.6); f0 = 0.; bri = 0.; esp = 0.; c = vec3(0.); e = mix(ceu(normalize(vec3(V.x * -1., .05 + max(q.y, 0.) * 6., V.z))), mix(vec3(.12, .17, .05), vec3(.13), b) * (uCorSol * .6 + uCeu * .5), est) * .8; } }
        else if (m == ${TECIDO}) { bri = 0.; esp = 0.; c *= .82 + .36 * texture2D(uRuido, vU * 6.).r; }
        else if (m == ${LUZINHA}) { e = vec3(1., .05, .03) * (.12 + 3. * uLuzes); c *= .3; }
        else if (m == ${DECALQUE}) { e = clara(texture2D(uDecal, vU).rgb) * 1.5; c = vec3(.01); bri = .25; }
        else if (m == ${JANTE}) { float a = atan(vU.y, vU.x), r = length(vU), raio = smoothstep(-.15, .15, cos(a * 7.) - .2), q = mix(raio, .55, uGira); c = mix(vec3(.02), mix(c, vec3(.8, .8, .78), step(.185, r)), max(q, step(.185, r))); e = vec3(1.6, .34, .04) * uTrava * (1. - q) * smoothstep(.2, .12, r); f0 = .2; }
        float so = 1. - vS, dif = max(dot(N, uSol), 0.) * so, y = clamp((vP.y - uAltura) * 1.6 + .25, .3, 1.); vec3 a = mix(uSolo * .55, uCeu, N.y * .5 + .5) * y; vec3 o = c * (uCorSol * dif + a) + e, R = reflect(V, N); float fr = f0 + (1. - f0) * pow(1. - max(dot(-V, N), 0.), 5.);
        vec3 amb = mix(vec3(.1, .1, .105) * (uCorSol * .5 * so + uCeu * .6), ceu(normalize(vec3(R.x, max(R.y, .02), R.z))), smoothstep(-.06, .1, R.y)); o += (amb * fr * bri * y + uCorSol * pow(max(dot(R, uSol), 0.), dur) * so * bri * (dur > 200. ? 1.6 : .4)) * esp;
        gl_FragColor = vec4(fim(neblina(o, vP)), uAlfa);
      }`
  });
}
/* O fantasma: o mesmo carro numa só cor, meio transparente (por amostras, para as peças não se verem umas através das outras), que se apaga ao pé da câmara. */
const materialFantasma = cor => new T.ShaderMaterial({
  uniforms: Object.assign({}, U, { uCor: { value: new T.Vector3(...cor) }, uForca: { value: 1 } }), alphaToCoverage: true,
  vertexShader: `attribute vec4 aCor; varying vec3 vP, vN; varying float vC; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * normal; vC = dot(aCor.rgb, vec3(.33)); gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: LUZ + `uniform vec3 uCor; uniform float uForca; varying vec3 vP, vN; varying float vC; void main() { vec3 V = normalize(vP - cameraPosition), N = normalize(vN); float f = pow(1. - abs(dot(V, N)), 2.), l = distance(vP, cameraPosition), a = mix(.58, 1., f) * smoothstep(3.5, 9., l) * uForca; if (a < .1) discard; vec3 c = uCor * uCor * (.22 + .5 * vC + f * 1.5) * (uCorSol * .3 * max(dot(N, uSol), 0.) + uCeu * .8 + .25); gl_FragColor = vec4(fim(neblina(c, vP)), a); }`
});

/* ---------- Montagem ---------- */
let formas = null;
const tudo = () => formas || (formas = Object.assign(corpo(PINTURAS.casa), { piloto: piloto(PINTURAS.casa), rf: roda(.3, PINTURAS.casa), rt: roda(.4, PINTURAS.casa), volante: volante(PINTURAS.casa), braco: braco(PINTURAS.casa) }));
export function carro(o = {}) {
  const F = tudo(), g = new T.Group(), corpoG = new T.Group(), mat = o.fantasma ? materialFantasma(o.fantasma) : materialCarro(o.painel), matR = o.fantasma ? mat : materialCarro(null); g.add(corpoG);
  const frente = new T.Mesh(F.frente, mat), tras = new T.Mesh(F.tras, mat), pil = new T.Mesh(F.piloto, mat), pilar = new T.Mesh(F.pilar, mat); corpoG.add(frente, tras, pil, pilar); let vol = null, matP = null; const bracos = [];
  if (!o.fantasma) { vol = new T.Group(); vol.v = new T.Mesh(F.volante, mat); vol.add(vol.v); vol.position.set(.335, .63, 0); vol.rotation.z = -.34; corpoG.add(vol); for (const s of [-1, 1]) { const m = new T.Mesh(F.braco, mat); m.lado = s; corpoG.add(m); bracos.push(m); } matP = materialCarro(o.painel); matP.transparent = true; matP.uniforms.uAlfa.value = .38; }
  const rodas = [[EIXO, .83, 0, F.rf], [EIXO, -.83, 1, F.rf], [-EIXO, .79, 0, F.rt], [-EIXO, -.79, 1, F.rt]].map(([x, z, e, geo], j) => { const eixo = new T.Group(), r = new T.Mesh(geo, matR); eixo.position.set(x, RODA, z); if (e) eixo.rotation.y = Math.PI; eixo.add(r); g.add(eixo); return { eixo, r, frente: j < 2, sinal: e ? 1 : -1, base: e ? Math.PI : 0 }; });
  let ang = 0; const mao = new T.Vector3(), dir = new T.Vector3(), eixoX = new T.Vector3(-1, 0, 0), cz = Math.cos(-.34), sz = Math.sin(-.34);
  /* O volante roda, as mãos vão com ele e os braços esticam-se até aos cotovelos */
  const vira = a => { vol.v.rotation.x = a; const c = Math.cos(a), s = Math.sin(a); for (const b of bracos) { const y = -.004 * c - .153 * b.lado * s, z = -.004 * s + .153 * b.lado * c, x = -.07; mao.set(vol.position.x + x * cz - y * sz, vol.position.y + x * sz + y * cz, z); dir.set(-.22, .43, .3 * b.lado).sub(mao); const l = dir.length(); b.position.copy(mao); b.scale.set(l, 1, 1); b.quaternion.setFromUnitVectors(eixoX, dir.normalize()); } };
  /* Na cabina esconde-se o que está atrás dos olhos; o pilar do halo fica transparente, como o vemos com os dois olhos. */
  const cabina = sim => { pil.visible = !sim; tras.visible = true; vol.visible = sim; for (const b of bracos) b.visible = sim; pilar.material = sim ? matP : mat; };
  if (!o.fantasma) { vira(0); cabina(false); }
  return { g, corpo: corpoG, frente, tras, piloto: pil, rodas, mat, matR, vira, cabina,
    /* roda: metros andados; rodasA: ângulo das rodas da frente (direita positiva); adorna: rolar e mergulhar */
    move(metros, rodasA, rola, mergulha, v, trava) { ang = (ang + metros / RODA) % (Math.PI * 2); for (const q of rodas) { q.r.rotation.z = ang * q.sinal; if (q.frente) q.eixo.rotation.y = q.base - rodasA; } corpoG.rotation.x = rola; corpoG.rotation.z = mergulha; if (!o.fantasma) { matR.uniforms.uGira.value = Math.min(1, v / 26); matR.uniforms.uTrava.value += ((trava > .3 && v > 14 ? 1 : 0) - matR.uniforms.uTrava.value) * .06; } } };
}
