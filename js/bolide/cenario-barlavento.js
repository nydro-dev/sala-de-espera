/* Bólide — o Circuito do Barlavento: o que lá há e onde (bancada grande, boxes, torre, ponte, socalcos, painéis solares).
   Dentro do circuito não há árvores, como no verdadeiro. Os números são metros a contar da meta; o lado é 0 à esquerda e 1 à direita. */
import mapa from "../data/circuito-barlavento-mapa.js";
import { solta } from "./terreno.js";
import { Obra, onde, COR, LISO, CHAPA, VIDRO, MURO, BOXES, SOLAR, DEGRAU } from "./mundo.js";

export default {
  mapa,
  quadro: { x: -262, z: -722, w: 852, h: 1364 }, /* o retângulo do mapa do chão: o que está dentro tem gravilha, asfalto e relva pintados de cima */
  foge: { 9: -.35, 13: -.45, 14: -.6 }, semEntrada: [6, 9, 15], /* curvas em que a pista cai para fora, e curvas sem corretor à entrada */
  drs: [[1372, 1675], [4584, 5286]], /* as duas zonas do circuito a sério; a segunda passa a meta */
  letras: [["CIRCUITO DO BARLAVENTO", "#1E4FA3", "#F6F4EC", 1], ["BARLAVENTO", "#F6F4EC", "#1E4FA3", 1]],
  reclames: [[-190, 560, 0]], /* placas seguidas ao longo do muro */
  travagens: [[640, 0], [950, 0], [1665, 1], [2275, 0], [2640, 1], [2985, 0], [3405, 1], [3965, 0]], /* onde se trava: 150, 100 e 50 m antes há uma placa */
  postos: [[560, 0], [780, 0], [940, 0], [1180, 1], [1420, 0], [1660, 1], [1880, 1], [2130, 0], [2330, 0], [2560, 0], [2760, 1], [2960, 0], [3110, 0], [3300, 1], [3480, 1], [3660, 0], [3870, 0], [4080, 0], [4290, 0], [4500, 0]],
  sebes: [[352, 640]], /* entre a reta e o estacionamento */
  /* câmaras da televisão: sítio, distância ao eixo e altura */
  tv: [[40, -11.5, 6.5], [330, 12.5, 2.2], [668, -30, 5.5], [905, -34, 9], [1010, 16, 2], [1170, 18, 4], [1430, -11, 3], [1722, 14, 6.5], [1985, 17, 3.5], [2230, -24, 8], [2390, -16, 2.2], [2700, 17, 6], [2950, -26, 5], [3130, 14, 3], [3470, 19, 7], [3740, -28, 6], [4000, 15, 2.4], [4300, -30, 7], [4560, -12, 3]],
  obras
};

function obras({ P, rnd, alt, S, ponto, chao, poe, bancos, senta, rumo, somb, portico, socalcos, predios, agua }) {
  bancada(); boxes(); torre(); ponte(); portico();
  /* os socalcos estão pintados de azul e branco na primeira curva, de branco no alto e de vermelho e branco ao fundo */
  socalcos(mapa.socalcos.slice().sort((a, b) => Math.atan2(a[1], a[0] - 200) - Math.atan2(b[1], b[0] - 200)), (x, z, j, k) => z < -590 ? [(j + k) % 2 ? COR.branco : COR.ceu, COR.azul] : [z > 250 ? k % 2 ? COR.branco : [196, 66, 52] : [232, 230, 224], COR.branco]);
  predios(3, { 5: 6.5, 6: 8.6, 9: 7, 12: 6.6, 13: 9.9, 15: 3.4 }); paineis(); agua();

  /* A bancada grande: cobertura de chapa inclinada sobre colunas brancas, 374 m ao longo da reta */
  function bancada() {
    const [cx, cz, L, B, ang] = mapa.predios[0], f = onde(cx, cz, ang * Math.PI / 180), o = new Obra(), g = new Obra(), h = L / 2, y = alt(cx, cz) - .3, w0 = -B / 2, w1 = B / 2, cad = [[30, 79, 163], [226, 224, 216], [30, 79, 163], [194, 69, 45]];
    for (let j = 0; j < 17; j++) { /* blocos de cadeiras com escadas pelo meio */
      const a = -h + j * 22, b = a + 20.8; bancos(o, g, f, a, b, w0 + .6, 6.5, y + 2.3, y + 12.6, 17, cad[j % 4], true, j); o.face(f(b + 1.2, w0 + .6, y + 2.25), f(b, w0 + .6, y + 2.25), f(b, 6.5, y + 12.55), f(b + 1.2, 6.5, y + 12.55), [170, 168, 162], DEGRAU, { sb: .6, sc: .45 });
      o.face(f(b + .6, w0 - .8, y + 17.6), f(b + .6, 9.6, y + 14.2), f(b + .6, 9.6, y + 15), f(b + .6, w0 - .8, y + 18.4), COR.branco, LISO, { sb: .75, sc: .75 }); /* vigas brancas por baixo da cobertura */
    }
    o.face(f(h, w0, y), f(-h, w0, y), f(-h, w0, y + 2.9), f(h, w0, y + 2.9), COR.branco, MURO, { sb: .8 }); o.face(f(-h, 6.5, y + 12.6), f(h, 6.5, y + 12.6), f(h, 6.5, y + 15.2), f(-h, 6.5, y + 15.2), COR.escuro, VIDRO);
    o.face(f(h, 6.5, y + 12.6), f(-h, 6.5, y + 12.6), f(-h, 6.5, y + 15.2), f(h, 6.5, y + 15.2), [90, 96, 108], VIDRO); o.face(f(-h, 8, y - 1), f(h, 8, y - 1), f(h, 8, y + 12.6), f(-h, 8, y + 12.6), COR.branco, LISO, { sb: .8 });
    for (const u of [-h, h]) { const a = f(u, w0, y), b = f(u, 8, y), c = f(u, 8, y + 12.6), d = f(u, w0, y + 2.3); if (u < 0) o.face(a, b, c, d, COR.branco, LISO); else o.face(b, a, d, c, COR.branco, LISO); }
    const C = (u, w, d = 0) => f(u, w, y + 18.6 - (w - w0 + 1.5) * .155 + d); /* a cobertura desce para trás */
    o.face(C(-h - 3, w1 + 3), C(h + 3, w1 + 3), C(h + 3, w0 - 1.5), C(-h - 3, w0 - 1.5), COR.chapa, CHAPA); o.face(C(-h - 3, w0 - 1.5, -.7), C(h + 3, w0 - 1.5, -.7), C(h + 3, w1 + 3, -.7), C(-h - 3, w1 + 3, -.7), [206, 212, 222], LISO);
    o.face(C(h + 3, w0 - 1.5, -.7), C(-h - 3, w0 - 1.5, -.7), C(-h - 3, w0 - 1.5), C(h + 3, w0 - 1.5), COR.branco, LISO); o.face(C(-h - 3, w1 + 3, -.7), C(h + 3, w1 + 3, -.7), C(h + 3, w1 + 3), C(-h - 3, w1 + 3), COR.branco, LISO);
    for (const s of [-1, 1]) { const u = s * (h + 3), q = [C(u, w0 - 1.5, -.7), C(u, w1 + 3, -.7), C(u, w1 + 3), C(u, w0 - 1.5)]; if (s < 0) o.face(...q, COR.branco); else o.face(q[1], q[0], q[3], q[2], COR.branco); }
    for (let j = 0; j <= 16; j++) { const q = f(-h + 4 + j * (L - 8) / 16, w1 - .5, 0); o.coluna(q[0], y - 2, y + 15, q[2], .55, COR.branco, 8); }
    for (let j = 0; j < 5; j++) { const u = -120 + j * 60; o.placa(f(u + 15, w0 - 1.62, y + 17.2), f(u - 15, w0 - 1.62, y + 17.2), 2.1, [12, 0, 11, 0, 12][j]); }
    poe(o); senta(g); somb.push([[f(-h - 3, w0 - 1.5), f(h + 3, w0 - 1.5), f(h + 3, w1 + 3), f(-h - 3, w1 + 3)], 16.5, false], [[f(-h, w0), f(h, w0), f(h, 8), f(-h, 8)], 9, true]);
  }
  /* As boxes: portas em baixo, vidro em cima, cobertura clara; e os toldos no muro das boxes */
  function boxes() {
    const [cx, cz, L, B, ang] = mapa.predios[1], f = onde(cx, cz, ang * Math.PI / 180), o = new Obra(), h = L / 2, y = alt(cx, cz) - .2, w = B / 2;
    o.caixa(f, -h, h, -w, w, y, y + 4.9, COR.creme, BOXES, { lados: LISO, topo: null }); o.caixa(f, -h + 2, h - 2, -w + 2.4, w - 2.4, y + 4.9, y + 9, COR.branco, VIDRO, { topo: null }); o.caixa(f, -h - 1, h + 1, -w - .6, w + .6, y + 4.7, y + 5.15, COR.branco, LISO, { topo: COR.areia, baixo: COR.branco });
    o.caixa(f, -h - 1.5, h + 1.5, -w - .4, w + .4, y + 9, y + 9.7, COR.branco, LISO, { topo: [206, 190, 158], baixo: [170, 164, 150] }); for (let j = 0; j < 12; j++) o.caixa(f, -h + 14 + j * 30, -h + 18 + j * 30, -2, 2, y + 9.7, y + 11.3, COR.cinza);
    for (let j = 0; j < 6; j++) { const u = -h + 34 + j * 60; o.placa(f(u - 11, w + .66, y + 5.35), f(u + 11, w + .66, y + 5.35), 1.5, [13, 6, 11, 4, 2, 13][j]); }
    for (let j = 0; j < 10; j++) { const i = S(20 + j * 34), g = onde(...((q) => [q[0], q[2]])(ponto(i, P.dir[i] + 1.5, 0)), rumo(i)), b = chao(i, P.dir[i]); o.caixa(g, -2.6, 2.6, -.5, 1, b + .9, b + 2, [COR.azulejo, COR.branco, COR.vermelho][j % 3], LISO, { topo: COR.escuro }); o.caixa(g, -2.8, 2.8, -.9, 1.4, b + 2.9, b + 3.05, COR.branco, LISO, { baixo: COR.cinza }); for (const u of [-2.6, 2.6]) o.caixa(g, u - .05, u + .05, .9, 1, b, b + 2.9, COR.escuro); }
    for (let j = 0; j < 16; j++) { const u = -h + 12 + j * 22 + rnd() * 3, v = -w - 22 - rnd() * 6, c = [COR.branco, COR.azulejo, COR.branco, COR.vermelho, COR.creme, COR.escuro][j % 6], q = f(u, v, 0), b = alt(q[0], q[2]); o.caixa(f, u, u + 15, v, v - 2.6, b + .6, b + 4, c, LISO, { topo: COR.branco }); o.caixa(f, u + 15.4, u + 17.8, v, v - 2.5, b + .4, b + 3.4, c, LISO); } /* camiões no parque das equipas */
    poe(o); somb.push([[f(-h - 1.5, -w), f(h + 1.5, -w), f(h + 1.5, w), f(-h - 1.5, w)], 9.6, true]);
  }
  /* A torre redonda, em anéis claros e vidro */
  function torre() {
    const [cx, cz, L] = mapa.predios[2], o = new Obra(), y = alt(cx, cz) - .5, R = L / 2 - 1.5, N = 30, anel = (r, y0, y1, cor, pad, r1 = r, m) => { for (let j = 0; j < N; j++) { const a = j / N * 6.2832, b = (j + 1) / N * 6.2832; o.face([cx + r * Math.cos(b), y0, cz + r * Math.sin(b)], [cx + r * Math.cos(a), y0, cz + r * Math.sin(a)], [cx + r1 * Math.cos(a), y1, cz + r1 * Math.sin(a)], [cx + r1 * Math.cos(b), y1, cz + r1 * Math.sin(b)], cor, pad, Object.assign({ u: j * 6.2832 * r / N }, m)); } };
    anel(R - 3, y, y + 4, [150, 60, 48], LISO); let b = y + 4;
    for (let k = 0; k < 4; k++) { const r = R - (k === 3 ? 2.5 : 0); anel(r - 2, b, b, COR.cinza, LISO, r); anel(r, b, b + 1.25, COR.branco, CHAPA); anel(r, b + 1.25, b + 1.25, COR.branco, LISO, r - 1.6); anel(r - 1.6, b + 1.2, b + 3.9, COR.branco, VIDRO, r - 1.6, { v: .55, h: 2.7 }); b += 3.9; }
    anel(R - 1, b, b + .8, COR.branco, LISO); anel(R - 1, b + .8, b + 1.2, COR.creme, LISO, 0); anel(R - 3, b, b, COR.cinza, LISO, R - 1); o.coluna(cx, b, b + 9, cz, .12, COR.branco, 4); poe(o); somb.push([Array.from({ length: 16 }, (_, j) => [cx + R * Math.cos(j * .3927), 0, cz + R * Math.sin(j * .3927)]), 20, true]);
  }
  /* A ponte de lados brancos, à saída da curva 3 */
  function ponte() {
    const i = S(1066), o = new Obra(), a = rumo(i) + Math.PI / 2 + .12, f = onde(P.x[i], P.z[i], a), y = P.y[i] + 5.6, L = Math.max(P.esq[i], P.dir[i]) + 7; o.caixa(f, -L, L, -2.6, 2.6, y, y + .7, [196, 194, 188], LISO, { baixo: COR.cinza }); for (const w of [-2.6, 2.6]) o.caixa(f, -L, L, w - .1, w + .1, y, y + 2.3, COR.branco, LISO);
    o.placa(f(9, -2.72, y + .45), f(-9, -2.72, y + .45), 1.7, 13); o.placa(f(-9, 2.72, y + .45), f(9, 2.72, y + .45), 1.7, 12);
    for (const u of [-L + 1.5, L - 1.5]) { const q = f(u, 0, 0), b = alt(q[0], q[2]) - 1.5; o.caixa(f, u - 1.4, u + 1.4, -2.4, 2.4, b, y, COR.creme, LISO); } poe(o); somb.push([[f(-L, -2.6), f(L, -2.6), f(L, 2.6), f(-L, 2.6)], 6.4, false]);
  }
  /* Painéis solares a norte e carros no estacionamento */
  function paineis() {
    const o = new Obra(), dentro = (g, x, z) => { let r = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) if ((g[i][1] > z) !== (g[j][1] > z) && x < (g[j][0] - g[i][0]) * (z - g[i][1]) / (g[j][1] - g[i][1]) + g[i][0]) r = !r; return r; }, sol = solta(mapa.solar), caixa = g => g.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])], [1e9, 1e9, -1e9, -1e9]), [a, b, c, d] = caixa(sol);
    for (let z = b + 4; z < d; z += 7.5) { let x0 = null; for (let x = a; x <= c + 6; x += 6) { const e = x <= c && dentro(sol, x, z); if (e && x0 === null) x0 = x; else if ((!e || x - x0 > 40) && x0 !== null) { if (x - x0 > 8) { const y0 = alt(x0, z), y1 = alt(x - 6, z); o.face([x0, y0 + .7, z + 1.8], [x - 6, y1 + .7, z + 1.8], [x - 6, y1 + 2.5, z - 1.6], [x0, y0 + 2.5, z - 1.6], COR.azul, SOLAR); } x0 = e ? x : null; } } }
    poe(o); const e = new Obra(), cores = [[214, 214, 212], [60, 62, 66], [150, 154, 158], [30, 44, 80], [160, 30, 28], [236, 236, 232], [96, 100, 104], [40, 74, 60]], ang = mapa.predios[0][4] * Math.PI / 180;
    mapa.parque.forEach(g => { const p = solta(g), [x0, z0, x1, z1] = caixa(p); if ((x1 - x0) * (z1 - z0) < 6000 || x1 > 0) return; const f = onde((x0 + x1) / 2, (z0 + z1) / 2, ang), R = Math.hypot(x1 - x0, z1 - z0) / 2; for (let w = -R; w < R; w += 8.4) for (let u = -R; u < R; u += 2.75) { if (rnd() > .2) continue; const q = f(u, w, 0); if (!dentro(p, q[0], q[2])) continue; const y = alt(q[0], q[2]), c = cores[rnd() * cores.length | 0], k = onde(q[0], q[2], ang + Math.PI / 2); e.caixa(k, -2.1, 2.1, -.88, .88, y + .3, y + .95, c, LISO, { topo: c }); e.caixa(k, -1.3, .9, -.76, .76, y + .95, y + 1.5, COR.preto, LISO, { topo: c }); } }); poe(e);
  }
}
