/* Bólide — o Circuito do Trópico: o que lá há e onde (as bancadas da reta, as boxes, a bancada em arco da primeira curva, os degraus da subida,
   os depósitos da água, os lagos e a cidade a toda a volta). Corre-se ao contrário dos ponteiros do relógio: as boxes ficam à esquerda.
   Os números são metros a contar da meta; o lado é 0 à esquerda e 1 à direita. */
import mapa from "../data/circuito-tropico-mapa.js";
import { solta, bytes } from "./terreno.js";
import { Obra, onde, COR, LISO, CHAPA, VIDRO, CADEIRAS, MURO, BOXES, DEGRAU, CASA, TALUDE, tampa, trelica } from "./mundo.js";

const G = Math.PI / 180, AMARELO = [242, 196, 48], VERDE = [18, 118, 70], AZUL = [28, 74, 150], BETAO = [192, 188, 178], BRANCO = COR.branco;

export default {
  mapa,
  quadro: { x: -240, z: -705, w: 880, h: 1230 },
  relva: [.8, 1.1, .85], seca: [.23, .1, .045], /* relva dos trópicos e terra vermelha */
  tons: [[136, 128, 118, 1], [40, 66, 28], [62, 86, 38], [84, 106, 48]], urbano: 640, /* a partir de quantos metros do meio do circuito a cidade é só pintada no chão */
  serra: h => h > 850 ? [54, 78, 40] : h > 800 ? [92, 100, 66, .5] : [136, 126, 114, 1],
  copas: [1, 1, 3, 1, 3], /* árvores redondas; pinheiros, só um ou outro na mata ao longe */
  redes: [1], semEntrada: [3, 7, 9, 13, 14, 15], drs: [[4150, 4309 + 300], [850, 1400]], /* a reta da meta e a reta de trás */
  letras: [["CIRCUITO DO TRÓPICO", "#0E6B3F", "#F7D038", 1], ["TRÓPICO", "#F7D038", "#0E4F8A", 1]],
  reclames: [[-430, 262, 1], [860, 1350, 1], [1760, 1985, 0], [3480, 3860, 1]],
  travagens: [[278, 1], [1389, 1], [2011, 0], [2304, 0], [2741, 0], [3255, 1]],
  postos: [[268, 1], [419, 1], [825, 1], [962, 0], [1292, 1], [1410, 0], [1584, 0], [1640, 1], [2035, 0], [2202, 0], [2374, 0], [2520, 1], [2805, 0], [2996, 1], [3296, 1], [3733, 1], [3861, 0], [4065, 1]], /* os verdadeiros, um a um */
  sebes: [],
  tv: [[40, 10, 7], [262, 12, 3], [372, 30, 9], [470, -16, 4], [640, 20, 6], [830, -13, 3], [1050, 14, 5], [1290, -10, 3], [1450, 30, 9], [1640, 24, 6], [1850, -14, 4], [2060, -34, 9], [2230, -30, 6], [2370, -22, 5], [2500, 22, 6], [2660, 20, 5], [2800, -26, 7], [2960, 20, 5], [3110, 26, 7], [3280, 20, 5], [3420, 24, 6], [3620, 12, 4], [3830, 12, 7], [4060, 12, 4], [4230, -12, 5]],
  obras
};

/* Uma peça com o perfil dado (quatro pontos, em w e y), de u0 a u1 */
const peca = (o, f, u0, u1, p, cor, m) => { for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; o.face(f(u1, a[0], a[1]), f(u0, a[0], a[1]), f(u0, b[0], b[1]), f(u1, b[0], b[1]), cor, LISO, m); } for (const u of [u0, u1]) o.face(...p.map(q => f(u, q[0], q[1])), cor, LISO, m); };

function obras({ P, W, alt, S, rnd, ponto, limite, poe, bancos, senta, somb, portico, casas, camioes, toldos, agua }) {
  portico(); bancada(0, true); bancada(1, false); bancada(2, false); boxes(); comando(); curva(); degraus(); passagem(); depositos(); sala(); agua(); casas(mapa.casas); cidade(); torres();

  /* As bancadas da reta, de betão à vista: cadeiras às cores entre pórticos e, na maior, uma cobertura fina que só se apoia atrás */
  function bancada(k, coberta) {
    const [cx, cz, L, B, ang] = mapa.predios[k], f = onde(cx, cz, (ang + 180) * G), o = new Obra(), g = new Obra(), h = L / 2, w0 = -B / 2, w1 = B / 2, q = f(0, w0), y = alt(q[0], q[2]) - .3, ya = y + 2.3, yb = ya + (w1 - w0) * .6, m = Math.round(L / 20), e = L / m, cor = [AMARELO, VERDE, BRANCO, AZUL];
    for (let j = 0; j < m; j++) { const a = -h + j * e; bancos(o, g, f, a + .8, a + e - .8, w0 + 1.1, w1, ya, yb, Math.round((w1 - w0) / .9), cor[(j + k) % 4], coberta, 20 * k + j); o.placa(f(a + e / 2 + 6.6, w0 - .05, y + .75), f(a + e / 2 - 6.6, w0 - .05, y + .75), 1.86, [12, 3, 13, 6, 8, 12, 9, 2][j % 8]); }
    for (let j = 0; j <= m; j++) { /* os pórticos: a escada em cima, o pilar inclinado por trás e, na coberta, a viga que segura o telhado */
      const u = -h + j * e, a = Math.max(-h, u - .8), b = Math.min(h, u + .8); o.face(f(b, w0 + 1.1, ya - .02), f(a, w0 + 1.1, ya - .02), f(a, w1, yb - .02), f(b, w1, yb - .02), BETAO, DEGRAU, coberta ? { sb: .62, sc: .5 } : {});
      peca(o, f, u - .3, u + .3, [[w1 - 7, y - 1], [w1 + 2.4, y - 1], [w1 + 1.2, yb + .4], [w1 - .2, yb - .1]], BETAO, { sb: .8, sc: .9 });
      if (coberta) { peca(o, f, u - .28, u + .28, [[w1 + .1, yb], [w1 + 1.5, yb], [w1 + 1.5, yb + 7.6], [w1 + .5, yb + 7.6]], BRANCO); peca(o, f, u - .2, u + .2, [[w1 + 1.5, yb + 6], [w1 + 1.5, yb + 7.7], [w0 - 3, yb + 9.6], [w0 - 3, yb + 9.2]], BRANCO, { sb: .8, sc: .8 }); }
    }
    o.face(f(h, w0, y - 1), f(-h, w0, y - 1), f(-h, w0, ya + .85), f(h, w0, ya + .85), BRANCO, MURO, { v: .4 }).face(f(h, w0, ya + .85), f(-h, w0, ya + .85), f(-h, w0 + 1.1, ya - .1), f(h, w0 + 1.1, ya - .1), BETAO);
    o.face(f(-h, w1, yb - 5), f(h, w1, yb - 5), f(h, w1, yb + 1.2), f(-h, w1, yb + 1.2), BETAO, LISO, { sb: .7 }); for (const s of [-1, 1]) peca(o, f, s * h - .2, s * h + .2, [[w0, y - 1], [w1, y - 1], [w1, yb + 1.2], [w0, ya + .85]], BETAO, { sb: .85 });
    if (coberta) {
      const C = (u, w, d = 0) => f(u, w, yb + 7.8 + (w1 - w) / (w1 - w0 + 3) * 1.95 + d), a = w0 - 3.2, b = w1 + 2; o.face(C(-h - 2, b), C(h + 2, b), C(h + 2, a), C(-h - 2, a), BRANCO, CHAPA).face(C(-h - 2, a, -.35), C(h + 2, a, -.35), C(h + 2, b, -.35), C(-h - 2, b, -.35), [204, 208, 210], LISO, { sb: .8, sc: .6 }).face(C(h + 2, a, -.9), C(-h - 2, a, -.9), C(-h - 2, a, .25), C(h + 2, a, .25), AMARELO).face(C(-h - 2, b, -.6), C(h + 2, b, -.6), C(h + 2, b, .1), C(-h - 2, b, .1), VERDE);
      for (const s of [-1, 1]) o.face(C(s * (h + 2), a, -.9), C(s * (h + 2), b, -.6), C(s * (h + 2), b, .1), C(s * (h + 2), a, .25), AMARELO); somb.push([[f(-h - 2, a), f(h + 2, a), f(h + 2, b), f(-h - 2, b)], yb + 8 - y, false]);
    } else for (let j = 0; j < m * 2; j++) { const u = -h + 5 + j * (L - 10) / (m * 2 - 1), q = f(u, w1 + .6), t = yb + 7, c = [AMARELO, VERDE, BRANCO, AZUL][j % 4]; o.coluna(q[0], yb - 1, t, q[2], .07, BRANCO, 4); o.face(f(u, w1 + .6, t - 1.5), f(u - 2.3, w1 + .9, t - 1.6), f(u - 2.3, w1 + .9, t - .2), f(u, w1 + .6, t - .1), c); }
    poe(o); senta(g); somb.push([[f(-h, w0), f(h, w0), f(h, w1), f(-h, w1)], (yb - y) * .7, true]);
  }
  /* As boxes: portas em baixo, a varanda e as salas de vidro por cima e, a cobrir também o pátio das equipas, um telhado branco só */
  function boxes() {
    const [cx, cz, L, B, ang] = mapa.predios[3], f = onde(cx, cz, (ang + 180) * G), o = new Obra(), h = L / 2, w = B / 2, q = f(0, w), y = alt(q[0], q[2]) - .1;
    o.caixa(f, -h, h, w - 17, w, y - 3, y + 4.5, BRANCO, BOXES, { pm: LISO, lados: LISO, topo: null, a: { v: -3 } }); o.caixa(f, -h - .3, h + .3, w - 17.4, w + 1.6, y + 4.5, y + 5, BRANCO, LISO, { topo: BETAO, baixo: COR.cinza }); o.caixa(f, -h, h, w + 1.5, w + 1.58, y + 5, y + 6, VERDE, LISO);
    o.caixa(f, -h + 3, h - 3, w - 15, w - 2.4, y + 5, y + 8.8, BRANCO, VIDRO, { topo: null });
    const C = (u, v, d = 0) => f(u, v, y + 9.2 + 1.9 * Math.cos((v - w + 12) / B * 2.4) + d), v = [w + 3.4, w - 5, w - 14, w - 24, w - 35, -w - 1]; /* o telhado, abaulado */
    for (let j = 0; j < 5; j++) o.face(C(-h - 2, v[j + 1]), C(h + 2, v[j + 1]), C(h + 2, v[j]), C(-h - 2, v[j]), [240, 240, 236], CHAPA).face(C(-h - 2, v[j], -.5), C(h + 2, v[j], -.5), C(h + 2, v[j + 1], -.5), C(-h - 2, v[j + 1], -.5), [200, 204, 206], LISO, { sb: .7, sc: .6 });
    o.face(C(-h - 2, v[0], -.75), C(h + 2, v[0], -.75), C(h + 2, v[0], .3), C(-h - 2, v[0], .3), AMARELO).face(C(h + 2, v[5], -.6), C(-h - 2, v[5], -.6), C(-h - 2, v[5], .1), C(h + 2, v[5], .1), BRANCO); for (const s of [-1, 1]) for (let j = 0; j < 5; j++) o.face(C(s * (h + 2), v[j], -.5), C(s * (h + 2), v[j + 1], -.5), C(s * (h + 2), v[j + 1]), C(s * (h + 2), v[j]), BRANCO);
    for (let u = -h + 5; u < h; u += 14) { const a = f(u, w + 2.4), b = f(u, -w), c = f(u, -4); o.coluna(a[0], y + 5, C(u, w + 2.4)[1], a[2], .14, BRANCO, 5); for (const e of [b, c]) o.coluna(e[0], y - 1, y + 10, e[2], .22, BRANCO, 5); }
    for (let j = 0; j < 7; j++) { const u = -h + 22 + j * 42; o.placa(f(u - 7.6, w + 1.62, y + 4.98), f(u + 7.6, w + 1.62, y + 4.98), 1.06, [12, 0, 13, 6, 12, 2, 13][j]); }
    poe(o); somb.push([[f(-h, -w), f(h, -w), f(h, w), f(-h, w)], 10.5, true]); toldos(34, 9, 30, [AMARELO, BRANCO, VERDE, AZUL], 0); camioes(f, h, -3, 12);
  }
  /* A direção da corrida, no princípio das boxes: três pisos e, por cima, a sala envidraçada que vê a pista toda */
  function comando() {
    const [cx, cz, L, B, ang] = mapa.predios[4], f = onde(cx, cz, (ang + 180) * G), o = new Obra(), h = L / 2, w = B / 2, q = f(0, w), y = alt(q[0], q[2]) - .4;
    o.caixa(f, -h, h, -w, w, y - 2, y + 10.4, BRANCO, VIDRO, { topo: null, lados: LISO }).caixa(f, -h - .5, h + .5, -w - .5, w + .5, y + 10.4, y + 11, BRANCO, LISO, { topo: BETAO, baixo: COR.cinza });
    for (const [a, b] of [[-h - .04, -h + 4], [h - 4, h + .04]]) o.caixa(f, a, b, w - .5, w + .5, y - 2, y + 11.4, BETAO); o.caixa(f, -8, 8, w - 13, w - 1, y + 11, y + 14.4, BETAO, LISO, { topo: null }); o.caixa(f, -10.5, 10.5, w - 15, w + 2.4, y + 14.4, y + 18, BRANCO, VIDRO, { topo: null, baixo: COR.cinza }); o.caixa(f, -11.3, 11.3, w - 15.8, w + 3.2, y + 18, y + 18.7, VERDE, LISO, { topo: BETAO, baixo: COR.cinza });
    const t = f(6, w - 8); o.coluna(t[0], y + 18.7, y + 29, t[2], .16, BRANCO, 5, LISO, .05); o.placa(f(-7.4, w + .05, y + 7.4), f(7.4, w + .05, y + 7.4), 2.1, 12); for (const e of [-1, 1]) o.placa(f(e * (h + .06), e * 10, y + 4.6), f(e * (h + .06), -e * 10, y + 4.6), 3.4, 12); poe(o); somb.push([[f(-h, -w), f(h, -w), f(h, w), f(-h, w)], 10.5, true], [[f(-10, w - 15), f(10, w - 15), f(10, w + 2), f(-10, w + 2)], 18, true]);
  }
  /* Um lanço de bancada de um ponto ao outro da frente, com o fundo para a direita: as cadeiras, a frente, as costas, os lados e o talude em que assenta */
  function lanco(o, g, a, b, fundo, sobe, filas, cor, semente, talude) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), f = onde((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0])), h = L / 2, y0 = Math.max(alt(a[0], a[1]), alt(b[0], b[1])) + (talude ? 1.1 : 2), y1 = y0 + sobe;
    bancos(o, g, f, -h + .5, h - .5, 0, fundo, y0, y1, filas, cor, false, semente); for (const s of [-1, 1]) { const u0 = s < 0 ? -h : h - .5; o.face(f(u0 + .5, 0, y0), f(u0, 0, y0), f(u0, fundo, y1), f(u0 + .5, fundo, y1), BETAO, DEGRAU); }
    o.face(f(h, 0, y0 - 4), f(-h, 0, y0 - 4), f(-h, 0, y0 + .75), f(h, 0, y0 + .75), BRANCO, MURO, { v: .5 }).face(f(-h, fundo, y0 - 4), f(h, fundo, y0 - 4), f(h, fundo, y1 + 1.1), f(-h, fundo, y1 + 1.1), BETAO, LISO, { sb: .75 });
    if (talude) { const c = f(0, fundo + 4), t = alt(c[0], c[2]) - .4, d = fundo + Math.max(2, (y1 + .9 - t) * 1.6); o.face(f(-h - .2, d, t), f(h + .2, d, t), f(h + .2, fundo, y1 + .9), f(-h - .2, fundo, y1 + .9), COR.verde, TALUDE); }
    somb.push([[f(-h, fundo - 1), f(h, fundo - 1), f(h, fundo), f(-h, fundo)], sobe, true]); return [f, h, y0, y1];
  }
  function pontas(o, f, u, fundo, y0, y1) { o.face(f(u, 0, y0 - 4), f(u, fundo, y0 - 4), f(u, fundo, y1 + 1.1), f(u, 0, y0 + .75), BETAO, LISO, { sb: .85 }); }
  /* A bancada em arco por fora da primeira curva */
  function curva() {
    const o = new Obra(), g = new Obra(), l = [[-37, 403.5], [-28.5, 416], [-20, 428], [-9, 439.8], [3, 450.5], [14, 459], [26, 466.5], [39, 473.6], [52.5, 480], [69, 484], [87, 486.4], [104, 487.5]]; let u;
    for (let j = 0; j + 1 < l.length; j++) { const r = lanco(o, g, l[j], l[j + 1], 17, 9.5, 18, [AMARELO, VERDE, BRANCO, AZUL][j % 4], 90 + j, false); if (!j) pontas(o, r[0], -r[1], 17, r[2], r[3]); u = r; } pontas(o, u[0], u[1], 17, u[2], u[3]); poe(o); senta(g);
  }
  /* Os degraus de betão da subida, agarrados à encosta por fora da pista, e a bancada desmontável da reta de trás */
  function degraus() {
    for (const [de, ate, passo, d, fundo, sobe, filas, cores, talude] of [[3790, 4215, 23, 16.5, 12, 5.6, 12, [[214, 210, 200], [214, 210, 200], VERDE, [214, 210, 200], AMARELO], true], [1040, 1335, 21, 15.5, 10.5, 6, 11, [AZUL, BRANCO], false]]) {
      const o = new Obra(), g = new Obra(); let k = 0, r = null; for (let s = de; s + passo <= ate + 1; s += passo) { const q = t => { const i = S(t), p = ponto(i, Math.max(d, limite(i, 1) + 4.5), 0); return [p[0], p[2]]; }; r = lanco(o, g, q(s), q(s + passo - .8), fundo, sobe, filas, cores[k % cores.length], 130 + k + de % 7 * 30, talude); if (!k) pontas(o, r[0], -r[1], fundo, r[2], r[3]); k++; } pontas(o, r[0], r[1], fundo, r[2], r[3]); poe(o); senta(g);
    }
  }
  /* A passagem de peões por cima da travagem para a primeira curva */
  function passagem() {
    const o = new Obra(), a = [-55, 388], b = [21, 368], L = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, f = onde((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0])), i = S(322), y = P.y[i] + 6.1; trelica(o, f, L, 1.5, y, 2.5, BRANCO); o.caixa(f, -L - .5, L + .5, -1.75, 1.75, y + 2.5, y + 2.72, VERDE, LISO, { baixo: COR.cinza });
    for (const u of [-L, L]) { const q = f(u, 0), t = alt(q[0], q[2]); o.caixa(f, u - 1.4, u + 1.4, -1.7, 1.7, t - 1, y + 2.6, BETAO); }
    for (const s of [-1, 1]) for (const [u, c] of [[-13, 12], [5, 0]]) o.placa(f(u - s * 8, s * 1.8, y + .1), f(u + s * 8, s * 1.8, y + .1), 2.25, c); poe(o); somb.push([[f(-L, -1.8), f(L, -1.8), f(L, 1.8), f(-L, 1.8)], 7, false]);
  }
  /* Os cinco depósitos da água e a torre deles, que se veem de toda a subida */
  function depositos() {
    const o = new Obra(), roda = (x, z, r) => { const l = []; for (let j = 0; j < 14; j++) l.push([x + r * Math.cos(j * .4488), 0, z + r * Math.sin(j * .4488)]); return l; };
    for (const [x, z, r, h] of [[-166, -630, 23.3, 11], [-159, -690, 23.3, 11], [-207, -673, 23.3, 11], [-168, -582, 16.6, 9.5], [-177, -548, 16.6, 9.5]]) { const y = alt(x, z) - 1.5; o.coluna(x, y, y + h, z, r, [224, 226, 222], 26, CHAPA).coluna(x, y + h, y + h + .9, z, r + .25, AZUL, 26).coluna(x, y + h + .9, y + h + 3, z, r + .25, [206, 210, 210], 26, LISO, .1); somb.push([roda(x, z, r), h, true]); }
    { const x = -201, z = -542, y = alt(x, z) - 1; o.coluna(x, y, y + 21, z, 2.7, BETAO, 12).coluna(x, y + 20, y + 25, z, 2.7, [224, 226, 222], 16, LISO, 7.4).coluna(x, y + 25, y + 30, z, 7.4, [232, 232, 226], 16).coluna(x, y + 28, y + 29, z, 7.5, AZUL, 16).coluna(x, y + 30, y + 31.6, z, 7.4, [206, 210, 210], 16, LISO, .1); somb.push([roda(x, z, 5), 28, true]); }
    poe(o);
  }
  /* O pavilhão grande por trás das boxes */
  function sala() { const o = new Obra(), p = solta(mapa.formas.sala); let a = 0, y = 1e9; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; y = Math.min(y, alt(q[0], q[1])); }); if (a < 0) p.reverse(); y -= .6; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; o.face([r[0], y, r[1]], [q[0], y, q[1]], [q[0], y + 9, q[1]], [r[0], y + 9, r[1]], [222, 222, 216], CHAPA).face([r[0], y + 7.4, r[1]], [q[0], y + 7.4, q[1]], [q[0], y + 8.6, q[1]], [r[0], y + 8.6, r[1]], VERDE); }); tampa(o, p, y + 9, [186, 188, 186]); poe(o); somb.push([p.map(q => [q[0], 0, q[1]]), 9, true]); }

  /* ---------- A cidade ----------
     Milhares de casas baixas, encostadas umas às outras, no sítio e com a altura das verdadeiras. Seis bytes cada: x e z (12 bits), comprimento
     e largura (6), ângulo (7) e altura (5). Vão em blocos de 320 m, para só se desenhar o que se vê. */
  function cidade() {
    const b = bytes(mapa.cidade), blocos = new Map(), paredes = [BRANCO, [232, 222, 200], [214, 196, 160], BRANCO, [206, 214, 214], [226, 200, 176], [178, 116, 84], [186, 180, 168], [206, 220, 200], [168, 106, 78]], telhas = [[170, 88, 62], [150, 78, 56], [184, 104, 74], [128, 74, 58]], lajes = [[176, 172, 162], [152, 150, 146], [198, 196, 190], [140, 134, 126]];
    for (let i = 0; i < b.length; i += 6) {
      const x = (b[i] << 4 | b[i + 1] >> 4) - 2048, z = ((b[i + 1] & 15) << 8 | b[i + 2]) - 2048, h = (b[i + 3] >> 2) / 2, w = ((b[i + 3] & 3) << 4 | b[i + 4] >> 4) / 2, f = onde(x, z, ((b[i + 4] & 15) << 3 | b[i + 5] >> 5) * 1.40625 * G), alto = ((b[i + 5] & 31) + 4) / 2, n = i / 6, s = n * 7919 % 101 / 101, dentro = W.dentro(x, z), k = Math.floor(x / 320) + "," + Math.floor(z / 320), o = blocos.get(k) || blocos.set(k, new Obra()).get(k);
      let y = 1e9, t = -1e9; for (const [u, v] of [[-h, -w], [h, -w], [h, w], [-h, w]]) { const q = f(u, v), a = alt(q[0], q[2]); y = Math.min(y, a); t = Math.max(t, a); } y -= .4; t += alto; const cor = dentro ? BRANCO : paredes[n * 37 % 10], agua2 = !dentro && s > .45 && h > w * .9;
      if (dentro || h * w > 120 || s < .5) { o.caixa(f, -h, h, -w, w, y, t + .5, cor, h * w > 120 ? LISO : CASA, { topo: null, a: { v: -.4 } }).face(f(-h, w, t), f(h, w, t), f(h, -w, t), f(-h, -w, t), dentro ? BETAO : lajes[n % 4]); if (!dentro && s < .16 && h * w < 120) { const u = h - 1.4, v = w - 1.4; o.caixa(f, u - .8, u + .8, v - .8, v + .8, t, t + 1.9, [44, 96, 170]); } } /* de laje, e uma em cada três com o depósito azul da água */
      else { const c = telhas[n % 4], r = t + w * .34, e = .35; o.caixa(f, -h, h, -w, w, y, t, cor, CASA, { topo: null, a: { v: -.4 } }).face(f(h + e, -w - e, t - .1), f(-h - e, -w - e, t - .1), f(-h - e, 0, r), f(h + e, 0, r), c).face(f(-h - e, w + e, t - .1), f(h + e, w + e, t - .1), f(h + e, 0, r), f(-h - e, 0, r), c); for (const u of [-h, h]) o.face(f(u, -w, t), f(u, w, t), f(u, 0, r), f(u, 0, r), cor); }
      if (x > -240 && x < 640 && z > -705 && z < 525) somb.push([[f(-h, -w), f(h, -w), f(h, w), f(-h, w)], alto, true]);
    }
    for (const o of blocos.values()) poe(o);
  }
  /* Os prédios altos: primeiro os que o mapa traz, depois os que recortam o horizonte, à sorte mas sempre os mesmos */
  function torres() {
    const o = new Obra(), L = bytes(mapa.longe), A = mapa.aneis, N = mapa.na, cota = (x, z) => { const dx = x - mapa.cx, dz = z - mapa.cz, r = Math.sqrt(dx * dx + dz * dz); let k = 0; while (k < A.length - 2 && A[k + 1] < r) k++; const j = (Math.round(Math.atan2(dz, dx) / 6.283185 * N) + N) % N, v = q => { const t = L[q * N + j] / 255; return t * t * 900; }, t = Math.min(1, Math.max(0, (r - A[k]) / (A[k + 1] - A[k]))); return v(k) * (1 - t) + v(k + 1) * t; };
    const cores = [BRANCO, [226, 214, 190], [206, 208, 206], [222, 196, 168], [196, 206, 212], [236, 230, 214]], torre = (x, z, l, b, a, h, y, n) => { const f = onde(x, z, a * G), u = l / 2, w = b / 2; o.caixa(f, -u, u, -w, w, y - 3, y + h, cores[n % 6], h > 24 && n % 5 === 0 ? VIDRO : CASA, { topo: BETAO, a: { v: 0 } }); if (h > 20) o.caixa(f, -u * .4, u * .4, -w * .5, w * .5, y + h, y + h + 3.6, cores[(n + 2) % 6]); };
    mapa.torres.forEach(([x, z, l, b, a, h], n) => torre(x, z, l, b, a, h, Math.abs(x) < 780 && z > -1250 && z < 1040 ? alt(x, z) : cota(x, z), n));
    [[-1.9, .5, 1900, 60], [-2.7, .35, 2600, 46], [-1.1, .4, 3000, 34], [.2, .5, 2400, 16], [1.7, .6, 2300, 22], [2.9, .5, 2100, 26]].forEach(([rumo, abre, longe, m], c) => { for (let j = 0; j < m; j++) { const a = rumo + (rnd() + rnd() - 1) * abre, r = longe * (.72 + rnd() * .9), x = mapa.cx + r * Math.cos(a), z = mapa.cz + r * Math.sin(a), l = 15 + rnd() * 9; torre(x, z, l, l * (.7 + rnd() * .5), rnd() * 90, 34 + rnd() * rnd() * 62, cota(x, z), j + c); } }); /* rumo: 0 este, 1,57 sul */
    poe(o);
  }
}
