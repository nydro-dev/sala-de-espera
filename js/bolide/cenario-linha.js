/* Bólide — o Circuito da Linha: o que lá há e onde (as duas bancadas da reta, as boxes, a torre, as bancadas do monte de dentro, as pontes,
   o pinhal ao longo da reta e as casas à volta). Os números são metros a contar da meta; o lado é 0 à esquerda e 1 à direita. */
import * as T from "../vendor/three.js";
import mapa from "../data/circuito-linha-mapa.js";
import { solta } from "./terreno.js";
import { Obra, onde, COR, LISO, CHAPA, VIDRO, MURO, BOXES, DEGRAU, TALUDE } from "./mundo.js";

export default {
  mapa,
  quadro: { x: -372, z: -612, w: 800, h: 1290 },
  pintadas: false, /* aqui as escapatórias são de relva e gravilha, e o asfalto é o das estradas de serviço e do traçado antigo */
  tons: [[138, 128, 100], [50, 66, 32], [78, 90, 44], [106, 116, 56]], serra: h => h > 260 ? [54, 72, 36] : h > 190 ? [70, 86, 42] : [112, 116, 66], /* ao fundo, a serra coberta de mata; em baixo, campos */
  copas: [0, 0, 0, 1, 2], /* que árvores há perto da pista: quase tudo pinheiros */
  semEntrada: [5, 8, 11], drs: [[3860, 4700], [1735, 2105]], /* a reta da meta e a reta interior */
  letras: [["CIRCUITO DA LINHA", "#17513F", "#F6F4EC", 1], ["LINHA", "#E9AE2B", "#101B36", 1]],
  reclames: [[-330, 420, 0], [1745, 2020, 1], [2400, 2560, 0]],
  travagens: [[538, 0], [810, 0], [1040, 0], [1264, 1], [2118, 1], [2608, 0], [2978, 1], [3278, 1], [3384, 0]],
  postos: [[101, 0], [135, 1], [303, 0], [947, 0], [1033, 0], [1146, 1], [1254, 0], [1480, 0], [1552, 0], [1746, 1], [1838, 1], [2061, 0], [2315, 0], [2551, 1], [2717, 1], [2913, 0], [3062, 0], [3140, 0], [3298, 0], [3408, 1], [3500, 0], [3616, 0], [3736, 1], [3887, 0], [4000, 0], [4125, 0]].map(([s, l]) => [(s - 430 + 4182.72) % 4182.72, l]), /* as cabinas verdadeiras, uma a uma */
  sebes: [],
  tv: [[60, -10.5, 6.5], [350, 9, 2.2], [560, -30, 6], [700, -9, 3], [850, -20, 8], [1000, 12, 2.6], [1130, -18, 6], [1290, 9, 3], [1400, -24, 7], [1600, 8, 2.4], [1760, -8, 5], [2000, 14, 3], [2240, -20, 8], [2440, 9, 3], [2640, -20, 6], [2860, -18, 4], [3010, 12, 6], [3110, -12, 2.6], [3240, -22, 7], [3420, -30, 8], [3600, -34, 9], [3790, 9, 3], [3980, -10, 5]],
  obras
};

function obras({ P, alt, S, poe, bancos, senta, somb, portico, casas, carros, camioes, toldos }) {
  const G = Math.PI / 180, AZUL = [30, 79, 163], VERDE = [38, 120, 92], CONCRETO = [198, 194, 184];
  portico(); bancada(0, true); bancada(1, false); boxes(); torre(); monte(); pontes(); curvo(); casas(mapa.casas); parques();

  /* As duas bancadas da reta, de betão: a primeira tem cobertura, a segunda é ao ar livre e tem mastros atrás */
  function bancada(k, coberta) {
    const [cx, cz, L, B, ang] = mapa.predios[k], f = onde(cx, cz, (ang + 180) * G), o = new Obra(), g = new Obra(), h = L / 2, w0 = -B / 2, w1 = B / 2 - 4, q = f(0, w0), y = alt(q[0], q[2]) - .3, ya = y + 2.6, yb = y + 14.4, m = coberta ? 7 : 6, e = L / m, cad = coberta ? [AZUL, [226, 224, 216], VERDE] : [VERDE, [226, 224, 216], AZUL];
    for (let j = 0; j < m; j++) { const a = -h + j * e; bancos(o, g, f, a, a + e - 1.5, w0 + 1.2, w1, ya, yb, 22, cad[j % 3], coberta, j + k * 9); o.face(f(a + e, w0 + 1.2, ya - .05), f(a + e - 1.5, w0 + 1.2, ya - .05), f(a + e - 1.5, w1, yb - .05), f(a + e, w1, yb - .05), CONCRETO, DEGRAU, coberta ? { sb: .6, sc: .45 } : {}); }
    o.face(f(h, w0, y - 1), f(-h, w0, y - 1), f(-h, w0, ya + .9), f(h, w0, ya + .9), COR.branco, MURO, { v: .4 }).face(f(h, w0, ya + .9), f(-h, w0, ya + .9), f(-h, w0 + 1.2, ya - .1), f(h, w0 + 1.2, ya - .1), CONCRETO);
    o.face(f(-h, w1, y - 2), f(h, w1, y - 2), f(h, w1, yb + 1.3), f(-h, w1, yb + 1.3), CONCRETO, LISO, { sb: .8 }).face(f(h, w1 - .05, yb), f(-h, w1 - .05, yb), f(-h, w1 - .05, yb + 1.3), f(h, w1 - .05, yb + 1.3), COR.branco);
    for (let j = 0; j < m; j++) { const u = -h + (j + .5) * e; o.placa(f(u + 7.2, w0 - .05, y + .75), f(u - 7.2, w0 - .05, y + .75), 2.02, j % 2 ? [11, 0][j >> 1 & 1] : 12); } /* o muro da frente, com os nomes pintados */
    for (const s of [-1, 1]) { const u = s * h, a = [f(u, w0, y - 1), f(u, w1, y - 2), f(u, w1, yb + 1.3), f(u, w0, ya + .9)]; if (s < 0) o.face(...a, CONCRETO, LISO, { sb: .85 }); else o.face(a[1], a[0], a[3], a[2], CONCRETO, LISO, { sb: .85 }); }
    for (let j = 0; j <= m; j++) { const u = -h + j * e; o.caixa(f, u - .35, u + .35, w1, w1 + 4, y - 2, yb - 1, CONCRETO); } /* contrafortes por trás */
    o.caixa(f, -h, h, w1, w1 + 3.6, yb - 4.5, yb - 4.1, COR.cinza, LISO, { baixo: COR.cinza });
    if (coberta) {
      const C = (u, w, d = 0) => f(u, w, yb + 5.6 - (w - w0) * .11 + d), a = w0 - 1.5, b = w1 + 3.4; /* a cobertura abre para a pista, presa a mastros por trás */
      o.face(C(-h - 2, b), C(h + 2, b), C(h + 2, a), C(-h - 2, a), COR.branco, CHAPA).face(C(-h - 2, a, -.5), C(h + 2, a, -.5), C(h + 2, b, -.5), C(-h - 2, b, -.5), [206, 212, 218], LISO, { sb: .8, sc: .6 }).face(C(h + 2, a, -1.1), C(-h - 2, a, -1.1), C(-h - 2, a, .1), C(h + 2, a, .1), AZUL).face(C(-h - 2, b, -.5), C(h + 2, b, -.5), C(h + 2, b), C(-h - 2, b), COR.branco);
      for (const s of [-1, 1]) { const u = s * (h + 2), q = [C(u, a, -.5), C(u, b, -.5), C(u, b), C(u, a)]; if (s < 0) o.face(...q, COR.branco); else o.face(q[1], q[0], q[3], q[2], COR.branco); }
      for (let j = 0; j <= m; j++) { const u = -h + j * e + (j ? j === m ? -.4 : 0 : .4); o.face(C(u, a + .5, -1.3), C(u, b, -1.9), C(u, b, -.5), C(u, a + .5, -.5), COR.branco, LISO, { sb: .75, sc: .75 }); const q = f(u, w1 + 2.6); o.coluna(q[0], y - 2, yb + 8.5, q[2], .3, COR.branco, 6); o.face(f(u - .08, w1 + 2.6, yb + 8.3), f(u + .08, w1 + 2.6, yb + 8.3), C(u + .08, a + 6), C(u - .08, a + 6), COR.branco); }
      for (let j = 0; j < 5; j++) { const u = -56 + j * 28; o.placa(f(u + 8.4, a - .06, C(0, a)[1] - 1.05), f(u - 8.4, a - .06, C(0, a)[1] - 1.05), 1.1, [12, 0, 11, 13, 0][j]); }
      somb.push([[f(-h - 2, a), f(h + 2, a), f(h + 2, b), f(-h - 2, b)], 17.5, false]);
    } else for (let j = 0; j < 12; j++) { const u = -h + 5 + j * (L - 10) / 11, q = f(u, w1 + .6), t = yb + 8, c = [VERDE, COR.branco, COR.ouro, AZUL][j % 4]; o.coluna(q[0], yb - 1, t, q[2], .07, COR.branco, 4); o.face(f(u, w1 + .6, t - 1.5), f(u - 2.3, w1 + .9, t - 1.6), f(u - 2.3, w1 + .9, t - .2), f(u, w1 + .6, t - .1), c); }
    poe(o); senta(g); somb.push([[f(-h, w0), f(h, w0), f(h, w1), f(-h, w1)], 9, true]);
  }
  /* As boxes: portas em baixo, a varanda e as salas de vidro em cima; os toldos no muro e os camiões por trás */
  function boxes() {
    const [cx, cz, L, B, ang] = mapa.predios[2], f = onde(cx, cz, ang * G), o = new Obra(), h = L / 2, q = f(0, B / 2), y = alt(q[0], q[2]) - .1, w = B / 2;
    o.caixa(f, -h, h, -w, w, y - 3, y + 4.5, COR.branco, BOXES, { lados: LISO, topo: null, a: { v: -3 } }); o.caixa(f, -h - .3, h + .3, -w - .3, w + 1.6, y + 4.5, y + 5, COR.branco, LISO, { topo: CONCRETO, baixo: COR.cinza }); o.caixa(f, -h, h, w + 1.5, w + 1.58, y + 5, y + 6, AZUL, LISO);
    o.caixa(f, -h + 4, h - 4, -w + 1, w - 3.4, y + 5, y + 8.6, COR.branco, VIDRO, { topo: null }); o.caixa(f, -h + 3, h - 3, -w + .4, w - 1.2, y + 8.6, y + 9.2, COR.branco, LISO, { topo: [196, 192, 182], baixo: COR.cinza }); for (let j = 0; j < 9; j++) o.caixa(f, -h + 14 + j * 27, -h + 18 + j * 27, -3, 0, y + 9.2, y + 10.6, COR.cinza);
    for (let u = -h + 4; u < h; u += 12) { const p = f(u, w - 1.6); o.coluna(p[0], y + 5, y + 8.7, p[2], .16, COR.branco, 5); }
    for (let j = 0; j < 6; j++) { const u = -h + 22 + j * 41; o.placa(f(u - 6.8, w + 1.62, y + 5.03), f(u + 6.8, w + 1.62, y + 5.03), .94, [12, 6, 11, 4, 0, 13][j]); }
    poe(o); somb.push([[f(-h, -w), f(h, -w), f(h, w), f(-h, w)], 9, true]); toldos(30, 8, 32, [VERDE, COR.branco, COR.ouro]); camioes(f, h, -w - 16, 11);
  }
  /* A torre de controlo, no princípio das boxes, com o bloco dos escritórios; e a sala de imprensa, o posto médico e o bar do parque */
  function torre() {
    const o = new Obra(), bloco = (k, alto, cor = COR.branco) => { const [cx, cz, L, B, ang] = mapa.predios[k], f = onde(cx, cz, ang * G), h = L / 2, w = B / 2, y = Math.min(alt(cx, cz), alt(...((q) => [q[0], q[2]])(f(-h, 0))), alt(...((q) => [q[0], q[2]])(f(h, 0)))) - .4; o.caixa(f, -h, h, -w, w, y, y + alto, cor, VIDRO, { topo: null, lados: LISO }); o.caixa(f, -h - .4, h + .4, -w - .4, w + .4, y + alto, y + alto + .6, COR.branco, LISO, { topo: [196, 192, 182], baixo: COR.cinza }); somb.push([[f(-h, -w), f(h, -w), f(h, w), f(-h, w)], alto, true]); return { f, h, w, y: y + alto + .6 }; };
    { const { f, h, w, y } = bloco(3, 6.7), a = h - 13, b = h - 2; o.caixa(f, a, b, -w + .4, w - .4, y, y + 7, COR.branco, LISO, { topo: null }); o.caixa(f, a - 1.4, b + 1.4, -w - 1.2, w + 1.2, y + 7, y + 10.3, COR.branco, VIDRO, { topo: null, baixo: COR.cinza }); o.caixa(f, a - 2, b + 2, -w - 1.8, w + 1.8, y + 10.3, y + 11, AZUL, LISO, { topo: CONCRETO, baixo: COR.cinza }); const q = f((a + b) / 2, 0); o.coluna(q[0], y + 11, y + 18, q[2], .1, COR.branco, 4); for (const s of [-1, 1]) if (s < 0) o.placa(f(b - .4, -w + .33, y + 4.4), f(a + .4, -w + .33, y + 4.4), 1.45, 12); else o.placa(f(a + .4, w - .33, y + 4.4), f(b - .4, w - .33, y + 4.4), 1.45, 12); somb.push([[f(a, -w), f(b, -w), f(b, w), f(a, w)], 17, true]); }
    bloco(4, 6.7); bloco(5, 3.3); bloco(6, 3.3); for (let k = 7; k < 11; k++) { const [cx, cz, L, B, ang] = mapa.predios[k], f = onde(cx, cz, ang * G), h = L / 2, w = B / 2, y = alt(cx, cz) - 1; o.caixa(f, -h, h, -w, w, y, y + 7.5, [214, 214, 208], CHAPA, { topo: null }).face(f(h + .3, -w - .3, y + 7.4), f(-h - .3, -w - .3, y + 7.4), f(-h - .3, 0, y + 9.2), f(h + .3, 0, y + 9.2), [150, 160, 168], CHAPA).face(f(-h - .3, w + .3, y + 7.4), f(h + .3, w + .3, y + 7.4), f(h + .3, 0, y + 9.2), f(-h - .3, 0, y + 9.2), [150, 160, 168], CHAPA); for (const s of [-1, 1]) o.face(f(s * h, -s * -w, y + 7.4), f(s * h, -s * w, y + 7.4), f(s * h, 0, y + 9.2), f(s * h, 0, y + 9.2), [214, 214, 208]); somb.push([[f(-h, -w), f(h, -w), f(h, w), f(-h, w)], 8.5, true]); } /* quatro armazéns encostados à última curva */
    { const p = solta(mapa.formas.apoio), y = alt(p[0][0], p[0][1]) - .8; let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); if (a < 0) p.reverse(); p.forEach((q, i) => { const r = p[(i + 1) % p.length]; o.face([r[0], y, r[1]], [q[0], y, q[1]], [q[0], y + 4.6, q[1]], [r[0], y + 4.6, r[1]], COR.branco); }); tampa(o, p, y + 4.6, [196, 192, 182]); somb.push([p.map(q => [q[0], 0, q[1]]), 4, true]); }
    poe(o);
  }
  function parques() { carros([0, 2, 3].map(i => solta(mapa.parque[i])), 114.4 * G, .17); } /* os três parques por trás das bancadas; o outro grande é o terreiro de asfalto no meio do gancho */
  /* A cobertura direita de um edifício de planta qualquer (os pontos no sentido em que a área é positiva) */
  function tampa(o, p, y, cor) { const f = new T.Shape(); p.forEach((q, i) => f[i ? "lineTo" : "moveTo"](q[0], -q[1])); const g = new T.ShapeGeometry(f), v = g.attributes.position.array, k = o.p.length / 3; for (let i = 0; i < v.length; i += 3) { o.p.push(v[i], y, -v[i + 1]); o.n.push(0, 127, 0, 0); o.c.push(...cor, LISO); o.u.push(v[i], v[i + 1]); } for (const q of g.index.array) o.i.push(q + k); g.dispose(); }
  /* As bancadas do monte de dentro: degraus de betão que sobem a encosta, viradas para fora. Cada uma vai de um ponto ao outro da frente, com a encosta à direita. */
  function monte() {
    const o = new Obra(), g = new Obra(); let k = 0;
    for (const [linha, fundo, filas, sobe] of [
      [[[82, -349], [58, -297], [38, -251], [26, -228], [11, -200], [0, -183], [-14, -163]], 6, 7, 3.4], [[[51, -321], [27, -278], [18, -262], [-10, -216]], 6, 7, 3.6], [[[26, -341], [74, -363]], 7.5, 8, 3.6], [[[-19, -278], [-1, -303]], 12, 11, 5.2],
      [[[-56, -224], [-48, -240]], 10, 10, 4.8], [[[-140, -127], [-147, -167]], 7.5, 8, 3.4], [[[-31, -143], [-91, -152]], 3, 4, 1.8], [[[-27, -171], [-87, -174]], 7, 8, 3.2], [[[-13, -209], [-33, -203], [-61, -202]], 6, 7, 3.2]])
      for (let i = 0; i + 1 < linha.length; i++) {
        const [a, b] = [linha[i], linha[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), f = onde((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0])), h = L / 2, q = f(0, 0), t = f(0, fundo), y0 = Math.max(alt(q[0], q[2]), alt(a[0], a[1]), alt(b[0], b[1])) + .35, y1 = y0 + sobe;
        bancos(o, g, f, -h, h, 0, fundo, y0, y1, filas, [[226, 224, 216], AZUL, [226, 224, 216], VERDE][k % 4], false, 60 + k); o.face(f(h, 0, y0 - 2), f(-h, 0, y0 - 2), f(-h, 0, y0 + .5), f(h, 0, y0 + .5), COR.branco, LISO); o.face(f(-h, fundo, y0 - 2), f(h, fundo, y0 - 2), f(h, fundo, y1 + 1), f(-h, fundo, y1 + 1), CONCRETO, LISO);
        for (const s of [-1, 1]) { const w = [f(s * h, 0, y0 - 2), f(s * h, fundo, y0 - 2), f(s * h, fundo, y1 + .3), f(s * h, 0, y0 + .3)]; if (s < 0) o.face(...w, CONCRETO); else o.face(w[1], w[0], w[3], w[2], CONCRETO); }
        /* por trás e dos lados, o talude de relva em que estão assentes */
        { const c = f(0, fundo + 2), g = alt(c[0], c[2]) - .4, d = fundo + (y1 + 1 - g) * 1.7, e = h + 3.5, T1 = f(-h, fundo, y1 + .9), T2 = f(h, fundo, y1 + .9), B1 = f(-e, d, g), B2 = f(e, d, g), F1 = f(-e, 0, y0 - 1.5), F2 = f(e, 0, y0 - 1.5); o.face(B1, B2, T2, T1, COR.verde, TALUDE).face(F1, B1, T1, f(-h, 0, y0 + .2), COR.verde, TALUDE).face(B2, F2, f(h, 0, y0 + .2), T2, COR.verde, TALUDE); }
        somb.push([[f(-h, fundo - 1), f(h, fundo - 1), f(h, fundo), f(-h, fundo)], sobe, true]); k++;
      }
    poe(o); senta(g);
  }
  /* Uma viga em treliça entre dois sítios à mesma altura: banzos, montantes e diagonais, dos dois lados do tabuleiro */
  function trelica(o, f, L, w, y, h, cor) {
    const barra = (u0, y0, u1, y1, z) => { const e = .07; o.face(f(u0 - e, z, y0), f(u0 + e, z, y0), f(u1 + e, z, y1), f(u1 - e, z, y1), cor); };
    for (const z of [-w, w]) { o.caixa(f, -L, L, z - .09, z + .09, y - .25, y + .05, cor).caixa(f, -L, L, z - .07, z + .07, y + h - .14, y + h, cor); const n = Math.max(2, Math.round(2 * L / (h * 1.15))), d = 2 * L / n; for (let j = 0; j <= n; j++) { const u = -L + j * d; barra(u, y, u, y + h, z); if (j < n) barra(j % 2 ? u : u + d, y, j % 2 ? u + d : u, y + h, z); } }
    o.caixa(f, -L, L, -w, w, y - .12, y, [150, 152, 150], LISO, { baixo: COR.cinza });
  }
  /* As duas pontes de peões: a de ferro, à saída da segunda curva, e a de betão com rampas, a meio da reta interior */
  function pontes() {
    const o = new Obra();
    { const a = [-279, 418], b = [-245, 377.5], L = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, f = onde(cx, cz, Math.atan2(b[1] - a[1], b[0] - a[0])), i = S(819), y = P.y[i] + 5.7; trelica(o, f, L, .95, y, 2.1, [44, 92, 160]);
      for (const s of [-1, 1]) { const q = f(s * (L + 2.6), 0), t = alt(q[0], q[2]); for (const w of [-.85, .85]) for (const u of [s * L, s * (L + 4.6)]) o.coluna(...((g) => [g[0], alt(g[0], g[2]) - .6, y - .1, g[2]])(f(u, w)), .16, COR.cinza, 5); const d = [f(s * L, -.9, y), f(s * L, .9, y), f(s * (L + 8), .9, t), f(s * (L + 8), -.9, t)]; o.face(...d, COR.cinza, DEGRAU); for (const w of [-.9, .9]) o.face(f(s * L, w, y), f(s * (L + 8), w, t), f(s * (L + 8), w, t + 1.05), f(s * L, w, y + 1.05), [44, 92, 160]); }
      somb.push([[f(-L, -1), f(L, -1), f(L, 1), f(-L, 1)], 6.4, false]); }
    { const pts = [[-102, 259], [-83, 178], [-51, 185], [-57, 214], [-59.5, 238]], i = S(1575), y = P.y[i] + 5.6, alto = [alt(-102, 259) + .1, y, y, null, alt(-59.5, 238) + .1]; alto[3] = y - (y - alto[4]) * .55;
      for (let j = 0; j < 4; j++) { const a = pts[j], b = pts[j + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, f = onde((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0])), ya = alto[j], yb = alto[j + 1], t = u => ya + (yb - ya) * (u + L) / (2 * L), W2 = 1.3, e = j === 1 ? 1.3 : 0;
        o.face(f(-L - e, W2, t(-L)), f(L + e, W2, t(L)), f(L + e, -W2, t(L)), f(-L - e, -W2, t(-L)), CONCRETO).face(f(-L - e, -W2, t(-L) - .55), f(L + e, -W2, t(L) - .55), f(L + e, W2, t(L) - .55), f(-L - e, W2, t(-L) - .55), COR.cinza, LISO, { sb: .6, sc: .6 });
        for (const w of [-W2, W2]) o.face(f(-L - e, w, t(-L) - .55), f(L + e, w, t(L) - .55), f(L + e, w, t(L) + 1.1), f(-L - e, w, t(-L) + 1.1), COR.branco, MURO, { v: .5 });
        if (j === 1) { o.placa(f(9, -W2 - .06, y - .5), f(-9, -W2 - .06, y - .5), 1.55, 13); o.placa(f(-9, W2 + .06, y - .5), f(9, W2 + .06, y - .5), 1.55, 12); for (const u of [-L, L]) { const q = f(u, 0); o.caixa(f, u - .5, u + .5, -1.1, 1.1, alt(q[0], q[2]) - .8, y - .5, CONCRETO); } somb.push([[f(-L, -1.3), f(L, -1.3), f(L, 1.3), f(-L, 1.3)], 6.2, false]); }
        else for (let u = -L + 5; u < L; u += 9) { const q = f(u, 0), z = alt(q[0], q[2]); if (t(u) - z > 1.6) o.caixa(f, u - .3, u + .3, -.9, .9, z - .6, t(u) - .5, CONCRETO); } } }
    poe(o);
  }
  /* O edifício em arco por trás da bancada B: três pisos de varandas, sem uso */
  function curvo() {
    const p = solta(mapa.formas.curvo), o = new Obra(), y = Math.min(...p.map(q => alt(q[0], q[1]))) - .5, h = 10.5; let area = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; area += q[0] * r[1] - r[0] * q[1]; }); if (area < 0) p.reverse();
    p.forEach((q, i) => { const r = p[(i + 1) % p.length], a = [r[0], y, r[1]], b = [q[0], y, q[1]]; for (let k = 0; k < 3; k++) { const y0 = y + .5 + k * 3.3; o.face([a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y0 + 2.2, b[2]], [a[0], y0 + 2.2, a[2]], COR.branco, VIDRO, { v: .55 }).face([a[0], y0 + 2.2, a[2]], [b[0], y0 + 2.2, b[2]], [b[0], y0 + 3.3, b[2]], [a[0], y0 + 3.3, a[2]], [226, 220, 206]); } o.face([a[0], y, a[2]], [b[0], y, b[2]], [b[0], y + .5, b[2]], [a[0], y + .5, a[2]], CONCRETO); });
    tampa(o, p, y + h, [190, 184, 172]); poe(o); somb.push([p.map(q => [q[0], 0, q[1]]), h, true]);
  }
}
