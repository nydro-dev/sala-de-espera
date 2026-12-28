/* Dívida — o Nelinho e a Vanessa, a cadeira elétrica dele: a cadeira faz-se aqui, peça a peça; o corpo é o das outras pessoas, sentado à medida.
   Está quase sempre no mesmo sítio, mas não é uma estátua: segue com a cabeça quem passa e levanta a mão quando fala. */
import * as T from "../vendor/tres.js";
import { Malha, MAT, GEN, cor } from "./malha.js";
import { passageiro, sentado } from "./gente.js";

const L = (rug, gen = GEN.normal) => [MAT.liso, rug, gen, 0], PRETO = cor(0x1B1C1E), PANO = cor(0x26282C), LARANJA = cor(0xD9591E), PRATA = cor(0xB9BCC0), giro = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
/* Pele lisa por anéis: R = [[ponto, …], …], todos com os mesmos pontos em roda; fecha as pontas se se pedir. */
function pele(m, R, c, mat, tampas = true) {
  const n = R[0].length, k = R.length, b = m.nv, s = (a, d) => [a[0] - d[0], a[1] - d[1], a[2] - d[2]], x = (a, d) => [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]], u = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
  for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) { const N = u(x(s(R[i][(j + 1) % n], R[i][(j + n - 1) % n]), s(R[Math.min(k - 1, i + 1)][j], R[Math.max(0, i - 1)][j]))); m.ponto(...R[i][j], ...N, j / n, i / k, typeof c === "function" ? c(i, j) : c, 1, mat); }
  for (let i = 0; i < k - 1; i++) for (let j = 0; j < n; j++) { const p = b + i * n + j, q = b + i * n + (j + 1) % n; m.i.push(p, q, q + n, p, q + n, p + n); }
  if (tampas) for (const [i, d] of [[0, -1], [k - 1, 1]]) { const a = R[i], ce = a.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n, t[2] + p[2] / n], [0, 0, 0]), o = R[i ? k - 2 : 1], co = o.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n, t[2] + p[2] / n], [0, 0, 0]), N = u(s(ce, co)), z = m.ponto(...ce, ...N, 0, 0, c, 1, mat), y = m.nv; for (const p of a) m.ponto(...p, ...N, 0, 0, c, 1, mat); for (let j = 0; j < n; j++) d > 0 ? m.i.push(z, y + j, y + (j + 1) % n) : m.i.push(z, y + (j + 1) % n, y + j); }
}
/* anel de um retângulo de cantos redondos, deitado num plano: centro, dois eixos com meia medida, e quanto arredonda */
const anel = (c, A, B, e = 4, n = 24) => Array.from({ length: n }, (_, j) => { const t = j / n * 2 * Math.PI, a = Math.cos(t), b = Math.sin(t), p = Math.sign(a) * Math.abs(a) ** (2 / e), q = Math.sign(b) * Math.abs(b) ** (2 / e); return [c[0] + A[0] * p + B[0] * q, c[1] + A[1] * p + B[1] * q, c[2] + A[2] * p + B[2] * q]; });
/* almofada: anéis de baixo para cima (ou de trás para a frente) ao longo de N, a arredondar nas pontas */
function almofada(m, c, A, B, N, c2, mat, e = 5) { const l = Math.hypot(...N), R = []; for (const [t, k] of [[-1, .86], [-.82, .97], [-.4, 1], [.4, 1], [.8, .97], [.96, .90], [1, .80]]) R.push(anel([c[0] + N[0] * t, c[1] + N[1] * t, c[2] + N[2] * t], A.map(v => v * k), B.map(v => v * k), e)); pele(m, R, c2, mat); return l; }

/* A Vanessa: virada para x, com o chão em y = 0. */
export function cadeira() {
  const m = new Malha(), tubo = (A, B, r, c, mat, n = 10) => m.tubo(A, B, r, r, n, c, mat, 1, false);
  /* a base: baterias por dentro, casco cor de laranja por fora */
  pele(m, [[-.36, .20, .60], [-.33, .245, .9], [-.20, .27, 1], [.06, .27, 1], [.20, .25, .97], [.29, .215, .8], [.32, .19, .55]].map(([x, y, k]) => anel([x, y - .02, 0], [0, .105 * k, 0], [0, 0, .215 * k], 5)), LARANJA, L(70)); m.caixa(-.03, .135, 0, .29, .035, .17, 0, PRETO, L(190));
  for (const z of [-1, 1]) { m.caixa(-.02, .30, z * .218, .13, .012, .004, 0, cor(0xF3E9D2), L(110)); m.caixa(.02, .265, z * .219, .19, .008, .004, 0, cor(0xFF9A3C), L(60, GEN.luz)); }
  /* rodas: duas grandes ao meio, quatro pequenas nas pontas */
  const roda = (x, z, r, w) => { const s = Math.sign(z), P = (d, q) => [x, q, z + s * d]; for (const [a, b, r0, r1] of [[-w, -w * .7, r * .93, r], [-w * .7, w * .7, r, r], [w * .7, w, r, r * .93], [w, w * 1.05, r * .93, r * .64], [-w, -w * 1.02, r * .93, .01]]) m.tubo(P(a, r), P(b, r), r0, r1, 26, PRETO, L(215)); m.tubo(P(-w, r), P(w * .72, r), r * .6, r * .6, 18, PRATA, L(80, GEN.metal), 1, true); m.tubo(P(w * .72, r), P(w * .86, r), r * .22, r * .16, 12, PRETO, L(120), 1, true); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; m.caixa(x + Math.cos(a) * r * .4, r + Math.sin(a) * r * .4, z + s * w * .74, r * .035, r * .035, .004, 0, PRETO, L(120)); } };
  for (const z of [-.275, .275]) { roda(-.03, z, .175, .038); roda(.36, z * .80, .09, .024); roda(-.41, z * .74, .09, .024); tubo([.36, .11, z * .80], [.36, .20, z * .80], .016, PRETO, L(120)); tubo([.36, .20, z * .80], [.20, .23, z * .66], .018, PRETO, L(120)); tubo([-.41, .11, z * .74], [-.41, .20, z * .74], .016, PRETO, L(120)); tubo([-.41, .20, z * .74], [-.25, .23, z * .62], .018, PRETO, L(120)); }
  /* assento, costas, apoios */
  tubo([-.05, .30, 0], [-.05, .43, 0], .055, PRETO, L(120), 14); m.caixa(-.01, .435, 0, .22, .012, .21, 0, PRETO, L(130)); almofada(m, [0, .485, 0], [.235, 0, 0], [0, 0, .225], [0, .045, 0], PANO, L(225));
  const inc = .16, ci = Math.cos(inc), si = Math.sin(inc), C = (v, d = 0, z = 0) => [-.225 - si * v - ci * d, .50 + ci * v - si * d, z]; almofada(m, C(.27), [-si * .27, ci * .27, 0], [0, 0, .215], [ci * .035, si * .035, 0], PANO, L(225)); m.caixa(...C(.27, .045), .006, .25, .19, 0, PRETO, L(150)); for (const z of [-.15, .15]) tubo(C(-.06, .055, z), C(.60, .055, z), .014, PRATA, L(80, GEN.metal)); tubo(C(.60, .055, -.15), C(.62, .14, -.15), .014, PRETO, L(190)); tubo(C(.60, .055, .15), C(.62, .14, .15), .014, PRETO, L(190));
  for (const z of [-.265, .265]) { tubo([-.20, .44, z], [-.20, .70, z], .014, PRETO, L(120)); tubo([-.20, .70, z], [.16, .70, z], .013, PRETO, L(120)); almofada(m, [.0, .725, z], [.17, 0, 0], [0, 0, .034], [0, .018, 0], PRETO, L(200), 4); }
  /* o comando, do lado direito, e a campainha do lado esquerdo */
  almofada(m, [.215, .735, .265], [.055, 0, 0], [0, 0, .036], [0, .022, 0], PRETO, L(130), 4); m.tubo([.225, .755, .265], [.228, .80, .265], .007, .006, 8, PRETO, L(120)); m.tubo([.228, .797, .265], [.229, .826, .265], .017, .013, 12, PRETO, L(150), 1, true); m.caixa(.185, .758, .265, .010, .002, .018, 0, cor(0x57D06A), L(60, GEN.luz)); m.tubo([.17, .742, -.265], [.17, .765, -.265], .028, .024, 14, PRATA, L(55, GEN.metal)); m.tubo([.17, .765, -.265], [.17, .776, -.265], .024, .008, 14, PRATA, L(55, GEN.metal), 1, true);
  /* pés, faróis, bandeira e o saco atrás */
  for (const z of [-.09, .09]) { tubo([.24, .43, z], [.43, .11, z], .014, PRATA, L(80, GEN.metal)); m.caixa(.52, .078, z * 1.15, .125, .008, .082, 0, PRETO, L(170)); m.caixa(.42, .105, z * 1.15, .010, .034, .078, 0, PRETO, L(170)); } for (const z of [-.12, .12]) { m.tubo([.285, .235, z], [.325, .235, z], .026, .034, 14, PRATA, L(60, GEN.metal)); m.tubo([.325, .235, z], [.329, .235, z], .032, .030, 14, cor(0xFFF1D0), L(40, GEN.luz), 1, true); } for (const z of [-.13, .13]) m.caixa(-.362, .235, z, .004, .016, .03, 0, cor(0xE0261C), L(60, GEN.luz));
  tubo([-.30, .30, -.20], [-.36, 1.62, -.20], .004, cor(0xE8E6DF), L(110), 6); for (const s of [1, -1]) { const A = [-.347, 1.60, -.20 + s * .001], B = [-.337, 1.40, -.20 + s * .001], D = [-.60, 1.485, -.20 + s * .02]; s > 0 ? m.tres(A, B, D, [0, 0, 0, 1, 1, .5], cor(0xF26A1B), 1, L(210)) : m.tres(B, A, D, [0, 0, 0, 1, 1, .5], cor(0xF26A1B), 1, L(210)); }
  almofada(m, C(.20, .13), [-si * .15, ci * .15, 0], [0, 0, .14], [ci * .055, si * .055, 0], cor(0x6B4A2A), L(215), 3.4); return m;
}
/* boné: copa de seis gomos e pala, no referencial da cabeça em descanso; cx: caixa da cabeça [x0, y0, z0, x1, y1, z1] */
function bone(cx) {
  const m = new Malha(), AM = cor(0x2B4A3A), ES = cor(0x1D2F27), CR = cor(0xD9D2BF), x = (cx[0] + cx[3]) / 2 - .004, z = (cx[2] + cx[5]) / 2, a = (cx[3] - cx[0]) / 2 + .003, b = (cx[5] - cx[2]) / 2 + .004, t = cx[4] + .006, alt = .098, R = [];
  for (let i = 0; i <= 10; i++) { const g = i / 10 * Math.PI / 2 * .99, k = Math.cos(g) ** .86; R.push(Array.from({ length: 36 }, (_, j) => { const w = -j / 36 * 2 * Math.PI, c = Math.cos(w), gomo = 1 - .018 * Math.abs(Math.cos(w * 3)) ** 14 * Math.sin(g * 2), frente = .010 * Math.max(0, c) ** 2 * Math.sin(g * 1.6); return [x + c * a * k * gomo + frente, t - alt + Math.sin(g) * alt - .014 * Math.max(0, -c) * (1 - i / 10), z + Math.sin(w) * b * k * gomo]; })); } pele(m, R, (i, j) => { const w = Math.abs(((j / 36 + .5) % 1 - .5) * 2 * Math.PI); return w < 1.05 && i < 8 ? CR : AM; }, L(235), false); m.tubo([x, t - .002, z], [x, t + .005, z], .009, .005, 10, ES, L(230), 1, true);
  /* dois riscos bordados à frente, e a pala, com espessura e em arco */
  for (const [v, c] of [[.036, cor(0xB4442E)], [.046, cor(0x2B4A3A)]]) for (let i = -5; i < 5; i++) { const P = (k, y) => { const w = k / 5 * .42, g = Math.asin(Math.min(1, y / alt)), q = Math.cos(g) ** .86; return [x + Math.cos(w) * a * q + .010 * Math.cos(w) ** 2 * Math.sin(g * 1.6) + .0012, t - alt + y, z + Math.sin(w) * b * q]; }; m.quatro(P(i + 1, v), P(i, v), P(i, v + .005), P(i + 1, v + .005), [0, 0, 1, 0, 1, 1, 0, 1], c, 1, L(230)); }
  const n = 14, P = (j, r, y) => { const w = (j / n - .5) * 1.75, c = Math.cos(w), s = Math.sin(w), l = r * .074 * (1 - (Math.abs(j / n - .5) * 2) ** 3.2); return [x + c * a + l * .985, t - alt + .008 + y - l * .20 - s * s * .022 * r, z + s * b * (1 + r * .03)]; };
  for (const [y, d] of [[.003, 1], [-.002, -1]]) for (let j = 0; j < n; j++) for (const [r0, r1] of [[-.05, .5], [.5, 1]]) { const A = P(j, r0, y), B = P(j, r1, y), C = P(j + 1, r1, y), D = P(j + 1, r0, y); d > 0 ? m.quatro(A, D, C, B, [0, 0, 1, 0, 1, 1, 0, 1], AM, .96, L(235)) : m.quatro(A, B, C, D, [0, 0, 1, 0, 1, 1, 0, 1], ES, .7, L(235)); } for (let j = 0; j < n; j++) m.quatro(P(j, 1, -.002), P(j, 1, .003), P(j + 1, 1, .003), P(j + 1, 1, -.002), [0, 0, 1, 0, 1, 1, 0, 1], AM, .9, L(235)); return m;
}

const G = Math.PI / 180, lim = (v, a, b) => v < a ? a : v > b ? b : v;
/* gen: { J, buf } do corpo. Devolve { poe(x, y, z, h), anda(dt, quem, fala), ve(bool) } */
export function nelinho(M, W, gen) {
  const J = gen.J, pose = (olha, sobe, resp, ri) => sentado(J, { anca: [-.075, .605, 0], costas: 11 - ri * 3 + resp, olha, baixa: -3 + ri * 7, coxa: 88, joelho: 74, pe: 6, abre: .10, maos: [[.12 + sobe * .13, .765 + sobe * .50, -.265 - sobe * .10], [.215, .80, .262]] }), p0 = pose(0, 0, 0, 0), g = new T.Group(), sg = new T.Group(), C = passageiro(M, J, gen.buf, [p0.m, p0.m]);
  C.u.aT1.value.set(1.55, 1.12, .62, 2); C.u.aT2.value.set(.42, .46, .58, 1); g.add(C.m); sg.add(C.s);
  /* a caixa da cabeça, tirada dos pontos do corpo que só obedecem a ela */
  const at = C.g[0].attributes, cx = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < at.position.count; i++) { let v = 0; for (let k = 0; k < 4; k++) if (at.aOsso.array[i * 4 + k] === 4) v += at.aPeso.array[i * 4 + k]; if (v < 240) continue; for (let k = 0; k < 3; k++) { const q = at.position.array[i * 4 + k] / 4000; cx[k] = Math.min(cx[k], q); cx[k + 3] = Math.max(cx[k + 3], q); } }
  const pecas = [[cadeira(), new T.Matrix4()], [bone(cx), new T.Matrix4()]].map(([m, mt]) => { const q = m.geometria(T), v = new T.Mesh(q, W.mMundo), s = new T.Mesh(q, W.mFundo); v.matrixAutoUpdate = s.matrixAutoUpdate = false; g.add(v); sg.add(s); return { v, s, mt }; }); g.matrixAutoUpdate = sg.matrixAutoUpdate = false; W.cena.add(g); W.sombras.add(sg);
  let x = 0, z = 0, h = 0, t = 0, ol = 0, mo = 0, ri = 0, junto = false;
  function arma() { const m = pose(ol, mo, Math.sin(t * 1.5) * .5, ri).m; C.pose(0, m); const o = 48; pecas[1].mt.set(m[o], m[o + 1], m[o + 2], m[o + 3], m[o + 4], m[o + 5], m[o + 6], m[o + 7], m[o + 8], m[o + 9], m[o + 10], m[o + 11], 0, 0, 0, 1); for (const p of pecas) for (const q of [p.v, p.s]) { q.matrix.copy(p.mt); q.matrixWorldNeedsUpdate = true; } g.updateMatrixWorld(true); sg.updateMatrixWorld(true); }
  const api = {
    get x() { return x; }, get z() { return z; }, ve(v) { g.visible = sg.visible = v; }, poe(X, Y, Z, H) { x = X; z = Z; h = H; for (const q of [g, sg]) { q.matrix.makeRotationY(-H).setPosition(X, Y, Z); q.matrixWorldNeedsUpdate = true; } arma(); },
    /* quem: para onde olha (o carro que passa); fala: está a falar; graca: acabou de dizer uma */
    anda(dt, quem, fala, graca) { if (!g.visible) return; const d = quem ? Math.hypot(quem.x - x, quem.z - z) : 99, a = quem && d < 45 ? giro(Math.atan2(quem.z - z, quem.x - x) - h) / G : 12 * Math.sin(t * .4); if (d > 70 && junto) return; junto = d > 70; t += dt; const k = 1 - Math.exp(-dt * 4.5); ol += (lim(Math.abs(a) > 120 ? 0 : a, -62, 62) - ol) * k; mo += ((fala ? .55 + .45 * Math.sin(t * 2.1) * Math.sin(t * .9) : d < 26 && d > 7 && quem && quem.v > 3 ? 1 : 0) - mo) * (1 - Math.exp(-dt * 5)); ri += ((graca ? 1 : 0) - ri) * k; arma(); }
  };
  api.ve(false); return api;
}
