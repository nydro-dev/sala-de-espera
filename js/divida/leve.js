/* Dívida — as casas vistas de longe, em versão leve: paredes direitas com o número de vãos e andares, telhado com beiral e chaminé. Não toca na placa gráfica: corre no obreiro. */
import { acaso } from "./malha.js";
import { CORES, escolhas, telhaDe, orelhas } from "./casas.js";

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), meio = (a, b, k = .5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/* Uma casa leve: paredes direitas com o número de vãos e andares, telhado com beiral, chaminé. */
export function casaLeve(m, c) {
  const e = escolhas(c, acaso(c.sd * 7919 + 13)), R = acaso(c.sd * 31 + 5), P = c.P, n = P.length, H = c.h, y = c.y, b0 = y - (c.fundo || .5), nA = c.n || Math.max(1, Math.round(H / 2.95)), sd = c.sd & 255, cw = e.cw, q = c.s === "predio" ? 6 : c.s === "pavilhao" ? 2 : 0;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], l = d2(a, b); if (l < .3) continue; const cega = l < 1.7 || c.k && c.k[i] & 2 || c.s === "anexo" && l < 5, nb = q === 2 ? Math.max(1, Math.round(l / 6)) : Math.max(1, Math.round(l / 3.05)), an = q === 2 ? H : nA, v0 = -(y - b0) / H * an;
    m.quatro([a[0], b0, a[1]], [b[0], b0, b[1]], [b[0], y + H, b[1]], [a[0], y + H, a[1]], [0, v0, nb, v0, nb, an, 0, an], cw, 1, [cega ? 1 : q, nb, an, sd]);
  }
  const tc = c.tc || telhaDe(c), T3 = [3, 0, 0, sd], alto = y + H;
  if (c.plano || !(c.tel && c.tel.length)) { const o = m.nv, Y = alto + .02; for (const p of P) m.ponto(p[0], Y, p[1], 0, 1, 0, p[0], p[1], c.lajeC || [150, 146, 138], 1, [5, 0, 0, sd]); for (const t of orelhas(P)) m.tri(o + t[0], o + t[1], o + t[2]); }
  let topo = alto; for (const t of c.tel || []) {
    let Q = t.q.map(v => v.slice()); const s = t.t === "s", inc = t.i || (s ? .2 : .42), bei = t.b === undefined ? .45 : t.b, chapa = !!t.m, mt = chapa ? [4, 0, 0, sd] : T3, cor = t.c || tc; if (s) for (let i = 0; i < (t.l || 0); i++) Q.push(Q.shift()); else if (d2(Q[0], Q[1]) + d2(Q[2], Q[3]) < d2(Q[1], Q[2]) + d2(Q[3], Q[0])) Q.push(Q.shift());
    const cx = (Q[0][0] + Q[1][0] + Q[2][0] + Q[3][0]) / 4, cz = (Q[0][1] + Q[1][1] + Q[2][1] + Q[3][1]) / 4, L = d2(Q[0], Q[1]) || 1, W = d2(Q[1], Q[2]) || 1, g = t.t === "h" ? bei : .2, ux = [(Q[1][0] - Q[0][0]) / L, (Q[1][1] - Q[0][1]) / L], uz = [(Q[2][0] - Q[1][0]) / W, (Q[2][1] - Q[1][1]) / W], E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [cx + ux[0] * i * (L / 2 + g) + uz[0] * j * (W / 2 + bei), cz + ux[1] * i * (L / 2 + g) + uz[1] * j * (W / 2 + bei)]), yb = alto - bei * inc, hc = yb + (W / 2 + bei) * inc, p = (v, h) => [v[0], h, v[1]], S = Math.hypot(W / 2 + bei, hc - yb), F = (A, B, C, D) => m.quatro(A, B, C, D, [0, 0, L, 0, L, S, 0, S], cor, 1, mt);
    if (s) { const h1 = alto + (W + bei) * inc; F(p(E[0], yb), p(E[1], yb), p(E[2], h1), p(E[3], h1)); topo = Math.max(topo, h1); continue; }
    const A = meio(E[0], E[3]), B = meio(E[1], E[2]); topo = Math.max(topo, hc); let k = 0; if (t.t === "h") k = Math.min(.5, (W / 2 + bei) / (L + 2 * bei)); const R0 = p(meio(A, B, k), hc), R1 = p(meio(A, B, 1 - k), hc);
    F(p(E[0], yb), p(E[1], yb), R1, R0); F(p(E[2], yb), p(E[3], yb), R0, R1); const X = (a, b, c, cor, mt, ao) => m.tres(a, b, c, [0, 0, W, 0, W / 2, S], cor, ao, mt);
    if (k) { X(p(E[1], yb), p(E[2], yb), R1, cor, mt, 1); X(p(E[3], yb), p(E[0], yb), R0, cor, mt, 1); } else { X(p(Q[1], alto - .05), p(Q[2], alto - .05), p(meio(Q[1], Q[2]), alto + W / 2 * inc), cw, [1, 1, 1, sd], .85); X(p(Q[3], alto - .05), p(Q[0], alto - .05), p(meio(Q[3], Q[0]), alto + W / 2 * inc), cw, [1, 1, 1, sd], .85); }
    if (bei > .2) m.quatro(p(E[3], yb - .1), p(E[2], yb - .1), p(E[1], yb - .1), p(E[0], yb - .1), [0, 0, 1, 0, 1, 1, 0, 1], CORES.branco, .4, [5, 0, 0, sd]);
  }
  if ((c.s === "moradia" || c.s === "antiga") && c.tel && c.tel.length) { const t = c.tel[0].q, X = (t[0][0] + t[1][0] + t[2][0] + t[3][0]) / 4, Z = (t[0][1] + t[1][1] + t[2][1] + t[3][1]) / 4, f = R() < .5 ? .35 : -.35; m.caixa(X + (t[1][0] - X) * f, topo + .1, Z + (t[1][1] - Z) * f, .38, .75, .27, Math.atan2(t[1][1] - t[0][1], t[1][0] - t[0][0]), cw, [1, 1, 1, sd], .95, 31); }
}
