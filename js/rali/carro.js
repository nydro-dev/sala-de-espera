/* Rali — o carro: um utilitário de rali feito de raiz, com azulejo nos flancos, quatro projetores no capô e lama que se vai agarrando.
   Também serve de fantasma e de cabina. Referencial do carro: x para a frente, y para cima, z para a direita; a origem está no chão, a meio dos eixos. */
import * as T from "../vendor/three.js";
import { U, NOITE } from "./noite.js";
import { Malha } from "./serra.js";

const PINTURA = 0, PRETO = 1, VIDRO = 2, TRAS = 3, FAROL = 4, BORRACHA = 5, JANTE = 6, DECALQUE = 7, TECIDO = 8, MOSTRADOR = 9, PAPEL = 10;
export const EIXO = 1.26, RODA = .335, VIA = .8;
const CAVA = [RODA + .01, .385, .6]; /* as cavas das rodas: altura do meio, raio do buraco no casco e até onde vão para dentro */
const branco = [236, 233, 224], azul = [22, 62, 142], ocre = [226, 158, 34], preto = [20, 21, 25], mist = (a, b, t) => a + (b - a) * t;

/* As secções da carroçaria, da frente para trás: x, fundo, meia largura, cintura, meia largura na cintura, tejadilho, meia largura do tejadilho */
const SEC = [[2.04, .34, .60, .52, .56, .56, .44], [2.0, .26, .76, .62, .68, .67, .56], [1.86, .20, .85, .69, .75, .735, .62], [1.55, .19, .90, .76, .79, .80, .66], [1.2, .19, .92, .815, .81, .855, .68], [.86, .19, .92, .87, .82, .905, .70], [.52, .19, .92, .895, .825, 1.15, .655], [.2, .19, .92, .91, .83, 1.355, .60], [-.05, .19, .92, .918, .83, 1.405, .60], [-.42, .19, .92, .925, .83, 1.42, .60], [-.5, .19, .92, .927, .83, 1.42, .60], [-1.0, .20, .93, .94, .83, 1.40, .585], [-1.42, .22, .93, .955, .82, 1.35, .56], [-1.72, .26, .92, .965, .80, 1.12, .64], [-1.86, .30, .90, .95, .78, .985, .68], [-1.96, .36, .86, .86, .74, .89, .64], [-1.99, .44, .74, .74, .66, .78, .56]];
const meio = s => { const [x, yb, w, b, wb, yr, wr] = s; return [[0, yb], [w * .78, yb], [w * .96, yb + .05], [w, yb + .2], [w, mist(yb, b, .62)], [w * .985, b - .07], [wb, b], [mist(wb, wr, .5) + .015, mist(b, yr, .52)], [wr, yr - .035], [wr * .72, yr], [0, yr + .012]].map(([z, y]) => [x, y, z]); };

function casco(M) {
  const g = SEC.map(s => { const m = meio(s); return m.map(p => [p[0], p[1], -p[2]]).slice(1).reverse().concat(m); }), L = g.length, C = g[0].length; /* da direita... do teto, pela esquerda, por baixo, até ao teto outra vez */
  const no = (a, b) => { const P = (i, j) => g[Math.max(0, Math.min(L - 1, i))][j < 0 ? C - 2 : j >= C ? 1 : j], /* no meio do teto, uma ponta do perfil continua na outra: sem isso ficava um vinco a meio do carro */ e = P(a + 1, b), f = P(a - 1, b), r = P(a, b + 1), l = P(a, b - 1), x1 = e[0] - f[0], y1 = e[1] - f[1], z1 = e[2] - f[2], x2 = r[0] - l[0], y2 = r[1] - l[1], z2 = r[2] - l[2]; const n = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2], q = Math.hypot(...n) || 1; return n.map(t => t / q); };
  for (let a = 0; a < L - 1; a++) for (let b = 0; b < C - 1; b++) {
    const j = b < 10 ? 9 - b : b - 10, x = (SEC[a][0] + SEC[a + 1][0]) / 2; /* j: que tira do perfil, de 0 (fundo) a 9 (teto) */
    let c = branco, m = PINTURA; if (j < 2) { c = preto; m = PRETO; } else if (j === 2) c = azul; else if (j === 5 && x < .86 && x > -1.9) c = ocre;
    if (x < .86 && x > .2 && j >= 6) { c = [14, 18, 26]; m = VIDRO; } else if (x < .2 && x > -1.42 && (j === 6 || j === 7)) { const pilar = x < -.42 && x > -.5; c = pilar ? preto : [12, 15, 22]; m = pilar ? PRETO : VIDRO; } else if (x < -1.42 && x > -1.86 && j >= 7) { c = [12, 15, 22]; m = VIDRO; } else if (x < 0 && x > -1.4 && j >= 8) c = azul;
    if (x > 1.2 && j >= 8) c = azul; if (x < -1.86 && j >= 3 && j < 8) c = azul; if (x > 2.0 || x < -1.96 && j < 4) { c = preto; m = PRETO; }
    const k = M.p.length / 3; for (const [u, v] of [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]]) { const p = g[u][v], n = no(u, v); M.v(p[0], p[1], p[2], -n[0], -n[1], -n[2], c, m); } M.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  /* as pontas do casco, fechadas: por ali viam-se as rodas por dentro. Por cima, a grelha da frente e o para-choques de trás. */
  for (const a of [0, L - 1]) for (let b = 0; b < C - 1; b++) { const o = [g[a][0][0], .55, 0], p = g[a][b], q = g[a][b + 1]; if (a) M.quad(o, p, q, q, preto, PRETO); else M.quad(o, q, p, p, preto, PRETO); }
  fora(M, [2.05, .33, -.56], [2.05, .33, .56], [2.05, .57, .5], [2.05, .57, -.5], preto, PRETO); fora(M, [-2.0, .42, .7], [-2.0, .42, -.7], [-2.0, .8, -.6], [-2.0, .8, .6], azul, PINTURA);
}
/* Um quadrilátero da carroçaria virado para fora, seja qual for a ordem dos cantos (os dois lados do carro são espelhados) */
function fora(M, a, b, c, d, cor, m, uv = [0, 0, 1, 0, 1, 1, 0, 1], y0 = .6) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2 - y0, cz = (a[2] + c[2]) / 2; if (n[0] * cx * .4 + n[1] * cy + n[2] * cz < 0) M.quad(b, a, d, c, cor, m, uv); else M.quad(a, b, c, d, cor, m, uv); }
function disco(M, x, y, z, r, nx, cor, m, N = 14, eixo = "x") { const k = M.p.length / 3; if (eixo === "x") { M.v(x, y, z, nx, 0, 0, cor, m, .5, .5); for (let j = 0; j <= N; j++) { const a = j / N * 6.2832; M.v(x, y + Math.sin(a) * r, z + Math.cos(a) * r, nx, 0, 0, cor, m, .5 + Math.cos(a) / 2, .5 + Math.sin(a) / 2); } } else { M.v(x, y, z, 0, 0, nx, cor, m, .5, .5); for (let j = 0; j <= N; j++) { const a = j / N * 6.2832; M.v(x + Math.cos(a) * r, y + Math.sin(a) * r, z, 0, 0, nx, cor, m, .5 + Math.cos(a) / 2, .5 + Math.sin(a) / 2); } } for (let j = 1; j <= N; j++) if ((nx > 0) === (eixo === "x")) M.i.push(k, k + j + 1, k + j); else M.i.push(k, k + j, k + j + 1); }

/* Os desenhos que vão no carro: o azulejo, o número da senha e o nome */
function decalques() {
  const cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = cv.height = 512; const A = "#1E4FA3", B = "#6d96dd", O = "#E0A526", W = "#F6F4EC";
  for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) { x.save(); x.translate(i * 64 + 32, j * 64 + 32); x.fillStyle = W; x.fillRect(-32, -32, 64, 64); for (let q = 0; q < 4; q++) { x.rotate(Math.PI / 2); x.fillStyle = A; x.beginPath(); x.moveTo(-32, -32); x.arc(-32, -32, 19, 0, Math.PI / 2); x.fill(); x.fillStyle = W; x.beginPath(); x.moveTo(-32, -32); x.arc(-32, -32, 12, 0, Math.PI / 2); x.fill(); x.fillStyle = O; x.beginPath(); x.moveTo(-32, -32); x.arc(-32, -32, 7, 0, Math.PI / 2); x.fill(); x.fillStyle = (i + j) % 2 ? A : B; x.beginPath(); x.ellipse(0, -14, 7, 14, 0, 0, 6.3); x.fill(); x.rotate(Math.PI / 4); x.fillStyle = (i + j) % 2 ? B : A; x.beginPath(); x.ellipse(0, -11, 4, 11, 0, 0, 6.3); x.fill(); x.rotate(-Math.PI / 4); } x.fillStyle = O; x.beginPath(); x.arc(0, 0, 5, 0, 6.3); x.fill(); x.restore(); }
  x.fillStyle = "#fff"; x.fillRect(0, 128, 256, 192); x.fillStyle = "#E9AE2B"; x.fillRect(0, 128, 256, 40); x.fillStyle = "#101B36"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "800 26px Jost, sans-serif"; x.fillText("RALI", 128, 150); x.font = "800 150px Jost, sans-serif"; x.fillText("57", 128, 250);
  x.fillStyle = A; x.fillRect(0, 320, 512, 64); x.fillStyle = W; x.font = "800 50px Jost, sans-serif"; x.fillText("SALA DE ESPERA", 256, 354); x.fillStyle = W; x.fillRect(256, 128, 256, 64); x.fillStyle = "#101B36"; x.font = "700 44px Jost, sans-serif"; x.fillText("A · 057", 384, 162);
  const t = new T.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
let geos = null;
function geometrias() {
  if (geos) return geos; const M = new Malha(), dv = (u0, v0, u1, v1) => [u0 / 512, 1 - v1 / 512, u1 / 512, 1 - v1 / 512, u1 / 512, 1 - v0 / 512, u0 / 512, 1 - v0 / 512]; casco(M);
  for (const s of [-1, 1]) {
    const lado = (x0, x1, y0, y1, z, u) => s > 0 ? fora(M, [x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], branco, DECALQUE, u) : fora(M, [x0, y0, -z], [x1, y0, -z], [x1, y1, -z], [x0, y1, -z], branco, DECALQUE, u);
    lado(-1.0, .82, .345, .60, .926, dv(0, 0, 448, 64)); lado(-.36, .16, .40, .82, .934, dv(0, 128, 256, 320));
    /* cavas das rodas: o fundo e a volta de dentro, a preto, e o alargamento por cima; o buraco no casco abre-se no desenho (FRAG). Eram um disco preto por fora do casco, que tapava as jantes do lado esquerdo e, atrás, deixava ver a carroçaria por dentro da roda. */
    for (const e of [-EIXO, EIXO]) {
      const [y, q, z] = CAVA, R = q + .015, V = [8, 8, 10], P = (j, w) => { const a = -.4 + j / 12 * (Math.PI + .8); return [e + Math.cos(a) * R, Math.max(.2, y + Math.sin(a) * R), s * w]; }; for (let j = 0; j < 12; j++) { const a = P(j, z), b = P(j + 1, z), c = P(j + 1, .925), d = P(j, .925), o = [e, .2, s * z]; if (s > 0) { M.quad(d, c, b, a, V, PRETO); M.quad(o, a, b, b, V, PRETO); } else { M.quad(a, b, c, d, V, PRETO); M.quad(o, b, a, a, V, PRETO); } }
      const N = 10, arco = [], r = []; for (let j = 0; j <= N; j++) { const a = -.12 + j / N * (Math.PI + .24); arco.push([e + Math.cos(a) * .425, RODA + Math.sin(a) * .425, s * .925]); r.push(.045); } M.tubo(arco, r, 6, branco, PINTURA);
    }
    M.caixa(-1.72, .12, s * .8, 0, .02, .34, .3, [30, 30, 34], PRETO); M.caixa(-.02, .19, s * .9, 0, 1.75, .09, .1, preto, PRETO); /* pala e saia */
    M.caixa(.62, .93, s * .95, .15, .1, .12, .2, azul, PINTURA); /* espelho */
    /* farolins e faróis: tiras que dão a volta ao canto, sempre por fora do casco (metidas nele, só se via um bico de cada), com rebordo. De cada ponto: x em baixo, x em cima e afastamento ao meio. */
    const luz = (y0, y1, p, cor, m) => p.slice(1).forEach((b, j) => {
      const a = p[j], u = r => (r[2] - p[0][2]) / (p[p.length - 1][2] - p[0][2]), P = (r, k, y, d = 1) => [r[k] * d, y, s * r[2] * d]; fora(M, P(a, 0, y0), P(b, 0, y0), P(b, 1, y1), P(a, 1, y1), cor, m, [u(a), 0, u(b), 0, u(b), 1, u(a), 1]);
      for (const [k, y, o] of [[0, y0, 9], [1, y1, 0]]) fora(M, P(a, k, y), P(b, k, y), P(b, k, y, .965), P(a, k, y, .965), preto, PRETO, undefined, o);
    });
    luz(.665, .80, [[-2.016, -2.012, .42], [-2.016, -2.010, .62], [-2.008, -2.0, .72], [-1.985, -1.98, .80], [-1.974, -1.972, .862], [-1.93, -1.915, .888]], [255, 40, 20], TRAS);
    luz(.50, .635, [[2.066, 2.058, .42], [2.062, 2.050, .58], [2.040, 2.020, .68], [2.016, 1.982, .76], [1.957, 1.915, .81]], [255, 240, 205], FAROL);
    M.caixa(-1.78, 1.34, s * .62, 0, .34, .24, .025, azul, PINTURA); M.caixa(-1.62, 1.18, s * .34, 0, .1, .28, .03, preto, PRETO); /* pontas e apoios da asa */
    disco(M, -2.03, .30, s * .02 + .4, .055, -1, [50, 46, 44], JANTE, 10);
  }
  M.caixa(-1.76, 1.52, 0, 0, .30, .03, 1.27, preto, PRETO); M.caixa(-1.90, 1.55, 0, 0, .02, .07, 1.27, ocre, PINTURA); M.caixa(-1.72, 1.40, 0, 0, .22, .025, 1.2, preto, PRETO);
  M.caixa(-.02, 1.41, 0, 0, .3, .075, .34, preto, PRETO); M.tubo([[-.9, 1.40, .3], [-1.05, 1.78, .3]], [.008, .004], 4, preto, PRETO); /* tomada de ar e antena */
  fora(M, [-2.012, .47, .58], [-2.012, .47, -.58], [-2.006, .62, -.58], [-2.006, .62, .58], branco, DECALQUE, dv(0, 320, 512, 384)); fora(M, [-2.013, .655, .24], [-2.013, .655, -.24], [-2.0, .765, -.24], [-2.0, .765, .24], branco, DECALQUE, dv(256, 128, 512, 192));
  fora(M, [.21, 1.37, -.5], [.21, 1.37, .5], [.06, 1.415, .5], [.06, 1.415, -.5], branco, DECALQUE, dv(0, 320, 512, 384));
  M.caixa(1.80, .70, 0, 0, .09, .09, 1.18, preto, PRETO); for (const z of [-.45, -.155, .155, .455]) { M.tubo([[1.72, .885, z], [1.88, .885, z]], [.10, .128], 14, [92, 95, 106], JANTE); disco(M, 1.881, .885, z, .12, 1, [255, 244, 214], FAROL, 14); disco(M, 1.72, .885, z, .10, -1, [70, 73, 84], JANTE, 14); }
  const rd = new Malha(), W = .125; { const N = 20, pf = [[-W, .24], [-W, .315], [-W * .8, RODA], [W * .8, RODA], [W, .315], [W, .24]]; const k = 0; pf.forEach(([z, r], a) => { for (let j = 0; j <= N; j++) { const g = j / N * 6.2832, nz = a < 2 ? -1 : a > 3 ? 1 : 0, nr = a > 0 && a < 5 ? 1 : 0, q = Math.hypot(nz, nr); rd.v(Math.cos(g) * r, Math.sin(g) * r, z, Math.cos(g) * nr / q, Math.sin(g) * nr / q, nz / q, [24, 23, 23], BORRACHA, j / N * 20, z); } if (a) for (let j = 0; j < N; j++) { const g = k + (a - 1) * (N + 1) + j; rd.i.push(g, g + 1, g + N + 1, g + 1, g + N + 2, g + N + 1); } }); for (const s of [-1, 1]) { for (let j = 0; j < N; j++) { const P = (i, w) => { const g = i / N * 6.2832; return [Math.cos(g) * .24, Math.sin(g) * .24, s * W * w]; }, a = P(j, 1), b = P(j + 1, 1), c = P(j + 1, .5), d = P(j, .5); if (s > 0) rd.quad(a, b, c, d, [16, 16, 18], PRETO); else rd.quad(d, c, b, a, [16, 16, 18], PRETO); } /* o aro, por dentro do pneu */ disco(rd, 0, 0, s * W * .55, .245, s, [16, 16, 18], PRETO, 18, "z"); for (let j = 0; j < 6; j++) { const a = j * 1.0472, c = Math.cos(a), e = Math.sin(a), P = (r, w) => [c * r - e * w, e * r + c * w, s * W * (.62 + r * 1.3)]; (s > 0 ? rd.quad(P(.03, -.042), P(.243, -.030), P(.243, .030), P(.03, .042), [240, 238, 230], JANTE) : rd.quad(P(.03, .042), P(.243, .030), P(.243, -.030), P(.03, -.042), [240, 238, 230], JANTE)); } disco(rd, 0, 0, s * W * .82, .05, s, ocre, JANTE, 8, "z"); } }
  /* a cabina: tablier, arcos de segurança, o volante à parte e o caderno do navegador */
  const cb = new Malha(); cb.quad([.62, .93, -.8], [.62, .93, .8], [.22, .99, .74], [.22, .99, -.74], [58, 60, 70], TECIDO); cb.quad([.22, .99, -.74], [.22, .99, .74], [.15, .66, .72], [.15, .66, -.72], [70, 73, 86], TECIDO); cb.tubo([[.24, .99, -.74], [.21, 1.0, 0], [.24, .99, .74]], [.022, .024, .022], 8, [96, 100, 114], TECIDO);
  for (const s of [-1, 1]) { cb.quad([.4, .92, s * .81], [-1, .95, s * .81], [-1, .3, s * .78], [.4, .3, s * .78], [84, 88, 102], TECIDO); cb.tubo([[.4, .925, s * .80], [-1, .95, s * .80]], [.03, .03], 6, [110, 114, 128], TECIDO); } cb.quad([.6, .3, -.8], [.6, .3, .8], [-1, .3, .8], [-1, .3, -.8], [40, 41, 48], TECIDO); /* portas e chão */
  cb.caixa(.225, .985, -.37, 0, .05, .02, .22, [90, 94, 108], TECIDO);
  for (const s of [-1, 1]) cb.tubo([[.80, .88, s * .80], [.5, 1.13, s * .70], [.2, 1.325, s * .615], [-.3, 1.37, s * .6]], [.032, .034, .036, .036], 6, preto, PRETO); cb.tubo([[.2, 1.35, -.62], [.18, 1.385, 0], [.2, 1.35, .62]], [.026, .028, .026], 6, preto, PRETO);
  for (const s of [-1, 1]) cb.tubo([[.62, .92, s * .74], [.18, 1.29, s * .57], [-.4, 1.33, s * .57]], [.02, .02, .02], 8, [44, 74, 140], PINTURA);
  cb.quad([.19, 1.0, -.34], [.19, 1.0, -.13], [.21, 1.10, -.13], [.21, 1.10, -.34], [255, 255, 255], MOSTRADOR, [0, 0, 1, 0, 1, 1, 0, 1]); cb.quad([.10, .86, .02], [.10, .86, .34], [.19, 1.05, .34], [.19, 1.05, .02], [255, 255, 255], PAPEL, [0, 0, 1, 0, 1, 1, 0, 1]);
  for (const [z, r] of [[.0, .2], [.36, -.2]]) cb.tubo([[-.12, .72, z + r * -.6], [.05, .84, z - r * .1], [.115, .92, z + r * .12]], [.05, .042, .026], 8, [190, 62, 44], TECIDO);
  const vo = new Malha(); { const a = [], r = []; for (let j = 0; j <= 22; j++) { const g = j / 22 * 6.2832; a.push([0, Math.sin(g) * .172, Math.cos(g) * .172]); r.push(.0165); } vo.tubo(a, r, 8, [76, 78, 90], TECIDO); for (const g of [.06, Math.PI - .06, -1.22, Math.PI + 1.22]) vo.tubo([[.02, Math.sin(g) * .03, Math.cos(g) * .03], [0, Math.sin(g) * .165, Math.cos(g) * .165]], [.020, .013], 6, [112, 116, 130], TECIDO); disco(vo, -.022, 0, 0, .052, -1, ocre, TECIDO, 18); disco(vo, -.024, 0, 0, .04, -1, [40, 70, 140], TECIDO, 18); vo.quad([-.012, .155, -.02], [-.012, .155, .02], [-.012, .19, .02], [-.012, .19, -.02], ocre, TECIDO); for (const s of [-1, 1]) { vo.tubo([[-.01, .03, s * .20], [-.02, .09, s * .185], [.02, .10, s * .15]], [.04, .042, .03], 7, [52, 104, 200], TECIDO); } }
  /* a alavanca do travão de mão, ao alto entre os dois bancos, como nos carros de rali */
  const al = new Malha(); al.tubo([[0, 0, 0], [.004, .2, 0], [.012, .32, 0]], [.012, .011, .010], 8, [120, 124, 138], TECIDO); al.tubo([[.010, .27, 0], [.012, .285, 0], [.015, .34, 0], [.018, .385, 0], [.018, .392, 0]], [.011, .0165, .0175, .015, .008], 10, ocre, TECIDO); al.caixa(0, 0, 0, 0, .05, .03, .04, [40, 41, 48], TECIDO);
  return geos = { corpo: M.geo(), roda: rd.geo(), cabina: cb.geo(), volante: vo.geo(), alavanca: al.geo(), decal: decalques() };
}

const VERT = /* glsl */`attribute vec3 aN; attribute vec4 aC; attribute vec2 aU; varying vec3 vP, vN, vL; varying vec4 vC; varying vec2 vU; void main() { vL = position; vC = aC; vU = aU; vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * aN; gl_Position = projectionMatrix * viewMatrix * p; }`;
const FRAG = "#define SEM_TRAS\n" + NOITE + /* glsl */`uniform sampler2D uDecal, uMostra, uPapel; uniform float uLama, uTrava; varying vec3 vP, vN, vL; varying vec4 vC; varying vec2 vU;
void main() {
  int m = int(vC.a * 255. + .5); if ((m <= ${PRETO} || m == ${DECALQUE}) && abs(vL.z) > ${(CAVA[2] + .01).toFixed(3)} && length(vec2(abs(vL.x) - ${EIXO}, vL.y - ${CAVA[0].toFixed(3)})) < ${CAVA[1]}) discard; /* as cavas das rodas */
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0. && m != ${PINTURA}) n = -n; vec3 a = clara(vC.rgb), e = vec3(0.); float b = .0, d = 0.;
  if (m == ${PINTURA}) b = .55; else if (m == ${VIDRO}) b = 1.; else if (m == ${JANTE}) b = .35; else if (m == ${PRETO}) b = .12;
  if (m == ${DECALQUE}) { a = clara(texture2D(uDecal, vU).rgb); b = .4; d = .35; }
  if (m == ${TRAS}) { vec2 q = abs(fract(vU * vec2(4., 2.)) - .5); e = vec3(1., .012, .010) * (.24 + 5.8 * uTrava) * (.55 + .45 * step(max(q.x, q.y), .42)); }
  if (m == ${FAROL}) e = COR_FAROL * 6. * uFF;
  if (m == ${MOSTRADOR}) { gl_FragColor = vec4(texture2D(uMostra, vU).rgb, 1.); return; }
  if (m == ${PAPEL}) { gl_FragColor = vec4(texture2D(uPapel, vU).rgb * vec3(1., .93, .78) * (.95 - .35 * length(vU - vec2(.5, .7))), 1.); return; }
  if (m == ${BORRACHA}) a *= .7 + .5 * step(.5, fract(vU.x));
  if (m != ${TECIDO} && m != ${VIDRO} && m != ${FAROL}) { vec4 r = texture2D(uRel, vL.xy * .9 + vL.z * .4), s = texture2D(uRel, vL.xz * .35 + vL.y * .5); float alto = 1. - smoothstep(.18, .30 + uLama * .85, vL.y - (s.a - .5) * .7); float k = clamp(uLama * 1.5 * alto * (.35 + r.b * 1.2) + uLama * .22 * step(vL.x, -1.4), 0., .88); a = mix(a, vec3(.16, .10, .055) * (.6 + .7 * r.b), k); b *= 1. - k; e *= 1. - k * .35; }
  vec3 l = luz(vP, n), c = a * l; l = reflect(-v, n); float f = .04 + .55 * pow(1. - max(dot(n, v), 0.), 4.);
  /* o verniz espelha o céu, a lua e os candeeiros; e um risco de luz ao alto dá-lhe a forma, que de noite se perdia */
  c += (ceuBase(l) * 1.7 * f + uCorLua * 7. * pow(max(dot(l, uLua), 0.), 40.) * (.3 + f)) * b; for (int i = 0; i < LUZES; i++) { vec3 q = uPL[i].xyz - vP; float d2 = dot(q, q); c += uPC[i] * pow(max(dot(l, q / sqrt(d2)), 0.), 24.) * b * .8 / (1. + d2 * .02); }
  c += uCorLua * .55 * pow(max(n.y, 0.), 2.) * b * (.25 + a) + a * uAmb * 1.1 + a * COR_FAROL * uFF * .035 * smoothstep(.2, 2.2, vL.x) + c * d * .2; 
  #ifdef CABINA
    /* por dentro: o clarão azulado do mostrador, o que volta da estrada pelo vidro e a luzinha de leitura do navegador */
    vec3 k = vec3(.24, 1.12, .44) - vL; float d3 = dot(k, k); c = a * (vec3(.34, .40, .55) * (.4 + .6 * abs(dot(n, v))) + vec3(1., .72, .38) * .09 / (.05 + d3) + COR_FAROL * uFF * .30 * max(n.y * .7 + n.x * .3, 0.)) + c * .25;
  #endif
  gl_FragColor = vec4(fim(nevoa(c, vP) + e), 1.);
}`;
/* O fantasma: só o contorno, aceso, com os farolins a dizer onde vai. */
const FANT = NOITE + /* glsl */`uniform vec3 uCor; uniform float uForca; varying vec3 vP, vN, vL; varying vec4 vC; varying vec2 vU; void main() { int m = int(vC.a * 255. + .5); vec3 v = normalize(cameraPosition - vP); float f = 1. - abs(dot(normalize(vN), v)); vec3 c = uCor * (.05 + pow(f, 2.2) * .85); if (m == ${TRAS}) c = vec3(1., .12, .06) * 1.4; if (m == ${FAROL}) c = vec3(1.2); gl_FragColor = vec4(c * uForca * exp(-length(cameraPosition - vP) * uNev * .6), 1.); }`;

export function carro(o = {}) {
  const G = geometrias(), g = new T.Group(), caixa = new T.Group(), fant = !!o.fantasma, uni = Object.assign({ uDecal: { value: G.decal }, uMostra: { value: o.painel || null }, uPapel: { value: o.papel || null }, uTrava: { value: 0 }, uForca: { value: .6 }, uCor: { value: new T.Vector3(...(o.fantasma || [1, 1, 1])) } }, U);
  const mat = new T.ShaderMaterial(fant ? { uniforms: uni, vertexShader: VERT, fragmentShader: FANT, transparent: true, depthWrite: false, blending: T.AdditiveBlending } : { uniforms: uni, vertexShader: VERT, fragmentShader: FRAG }), corpo = new T.Mesh(G.corpo, mat); if (fant) corpo.renderOrder = 70; caixa.add(corpo); g.add(caixa); g.rotation.order = "YZX"; caixa.rotation.order = "YZX";
  const rodas = [[EIXO, -VIA], [EIXO, VIA], [-EIXO, -VIA], [-EIXO, VIA]].map(([x, z]) => { const q = new T.Group(), r = new T.Mesh(G.roda, mat); q.position.set(x, RODA, z * 1.03); q.rotation.order = "YXZ"; q.add(r); if (fant) r.renderOrder = 70; g.add(q); return { q, r }; });
  let cab = null, vol = null, alav = null; if (o.painel) { const m2 = new T.ShaderMaterial({ defines: { CABINA: 1 }, uniforms: uni, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide }); cab = new T.Group(); cab.add(new T.Mesh(G.cabina, m2)); vol = new T.Group(); const v = new T.Mesh(G.volante, m2); vol.add(v); vol.position.set(.09, .885, -.37); vol.rotation.z = -.36; cab.add(vol); alav = new T.Mesh(G.alavanca, m2); alav.position.set(.0, .60, -.125); cab.add(alav); cab.visible = false; caixa.add(cab); vol.v = v; }
  let gira = 0, atras = 0;
  return { g, caixa, rodas, mat, uni, cabina(on) { if (cab) { cab.visible = on; } },
    /* rolar: metros andados; vira: ângulo das rodas; frente e tras: quanto se estende cada eixo; rola e merg: a carroçaria em cima das molas; presas: o travão de mão, que só segura as de trás */
    move(rolar, vira, rola, merg, frente, tras, afunda, presas) { gira = (gira + rolar / RODA) % 6.2832; if (!presas) atras = (atras + rolar / RODA) % 6.2832; rodas.forEach((r, j) => { r.q.rotation.y = j < 2 ? -vira : 0; r.r.rotation.z = -(j < 2 ? gira : atras); r.q.position.y = RODA - (j < 2 ? frente : tras); }); caixa.rotation.set(rola, 0, merg); caixa.position.y = afunda; }, vira(a) { if (vol) vol.v.rotation.x = a; }, puxa(a) { if (alav) alav.rotation.z = a; } };
}
export function larga() { if (geos) { for (const k in geos) geos[k].dispose(); geos = null; } }
