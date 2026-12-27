/* Sala de Espera — Bólide, a parte sem ecrã: os circuitos, o carro, os pilotos da casa e a repetição de uma volta.
   O servidor corre este mesmo ficheiro para confirmar os tempos do ranking. Por isso nada aqui usa o relógio, Math.random
   nem Math.sin e companhia (cada motor arredonda-os à sua maneira): só somas, produtos, divisões e raízes, que dão os
   mesmos bits em todo o lado. O mesmo comando, passo a passo, dá sempre a mesma volta, ao milésimo.
   Medidas em metros e segundos. O chão é o plano x (este), z (sul) e y para cima; o rumo h cresce para a direita;
   d é a distância ao eixo da pista (direita positiva) e s o caminho desde a linha de meta. */
(function (raiz) {
  "use strict";
  const LG = raiz.SalaLogica = raiz.SalaLogica || {};
  const lim = (v, a, b) => v < a ? a : v > b ? b : v, PI = 3.141592653589793;
  const HZ = 60, DT = 1 / HZ; /* 60 passos por segundo, um comando por passo; o ecrã desenha entre dois passos */
  const CORRETOR = 1.3, CARRO = 1; /* largura do corretor e meio carro */

  /* ---------- Seno, cosseno e arco tangente iguais em todos os motores ---------- */
  let SEN = 0, COS = 1;
  function roda(a) {
    const q = Math.round(a * .6366197723675814), r = a - q * 1.5707963267948966, e = r * r;
    const s = r * (1 + e * (-1 / 6 + e * (1 / 120 + e * (-1 / 5040 + e * (1 / 362880 - e / 39916800))))), c = 1 + e * (-.5 + e * (1 / 24 + e * (-1 / 720 + e * (1 / 40320 - e / 3628800))));
    const k = q & 3; if (k === 0) { SEN = s; COS = c; } else if (k === 1) { SEN = c; COS = -s; } else if (k === 2) { SEN = -s; COS = -c; } else { SEN = -c; COS = s; }
  }
  function arco(y, x) {
    const ay = Math.abs(y), ax = Math.abs(x), troca = ay > ax; let t = (troca ? ax : ay) / ((troca ? ay : ax) || 1), b = 0;
    if (t > .41421356237309503) { t = (t - 1) / (t + 1); b = PI / 4; }
    const e = t * t; let r = 0; for (let k = 21; k > 0; k -= 2) r = ((k & 2) ? -1 : 1) / k + e * r; /* 1 − t²/3 + t⁴/5 − … */
    r = b + t * r; if (troca) r = PI / 2 - r; if (x < 0) r = PI - r; return y < 0 ? -r : r;
  }

  /* ---------- Os circuitos ----------
     Cada js/data/circuito-*.js traz os pontos de controlo (de 10 em 10 m) de uma curva suave fechada; aqui passam a amostras de 2 em 2 m.
     Corre-se num de cada vez: usa(id) escolhe-o e devolve-o, e tudo o resto conta com ele. */
  const solta = a => { const o = new Float64Array(a.length); let t = 0; for (let i = 0; i < a.length; i++) { t += a[i]; o[i] = t / 100; } return o; }; /* diferenças em centímetros → metros */
  const PISTAS = {}; let P = null;
  const usa = id => P = PISTAS[id] || (PISTAS[id] = faz(id, raiz.SALA_CIRCUITOS[id])), pista = () => P || usa(Object.keys(raiz.SALA_CIRCUITOS)[0]);
  function faz(id, D) {
    const M = D.x.length, L = D.comp, H = L / M, n = Math.round(L / 2), ds = L / n;
    const X = solta(D.x), Y = solta(D.y), Z = solta(D.z), novo = () => new Float64Array(n);
    const x = novo(), y = novo(), z = novo(), tx = novo(), tz = novo(), k = novo(), sobe = novo(), lomba = novo(), meia = novo(), esq = novo(), dir = novo();
    for (let i = 0; i < n; i++) {
      const t = i * M / n, j = Math.floor(t), u = t - j, v = 1 - u, a = (j + M - 1) % M, b = j % M, c = (j + 1) % M, d = (j + 2) % M;
      const p0 = v * v * v / 6, p1 = (3 * u * u * u - 6 * u * u + 4) / 6, p2 = (-3 * u * u * u + 3 * u * u + 3 * u + 1) / 6, p3 = u * u * u / 6;
      const q0 = -v * v / 2, q1 = (3 * u * u - 4 * u) / 2, q2 = (-3 * u * u + 2 * u + 1) / 2, q3 = u * u / 2, r1 = 3 * u - 2, r2 = 1 - 3 * u;
      x[i] = X[a] * p0 + X[b] * p1 + X[c] * p2 + X[d] * p3; y[i] = Y[a] * p0 + Y[b] * p1 + Y[c] * p2 + Y[d] * p3; z[i] = Z[a] * p0 + Z[b] * p1 + Z[c] * p2 + Z[d] * p3;
      const dx = X[a] * q0 + X[b] * q1 + X[c] * q2 + X[d] * q3, dz = Z[a] * q0 + Z[b] * q1 + Z[c] * q2 + Z[d] * q3, m = Math.sqrt(dx * dx + dz * dz);
      tx[i] = dx / m; tz[i] = dz / m; k[i] = (dx * (Z[a] * v + Z[b] * r1 + Z[c] * r2 + Z[d] * u) - dz * (X[a] * v + X[b] * r1 + X[c] * r2 + X[d] * u)) / (m * m * m);
      sobe[i] = (Y[a] * q0 + Y[b] * q1 + Y[c] * q2 + Y[d] * q3) / m; lomba[i] = (Y[a] * v + Y[b] * r1 + Y[c] * r2 + Y[d] * u) / (m * m);
      meia[i] = (D.meia[b] * v + D.meia[c] * u) / 10; esq[i] = (D.muroE[b] * v + D.muroE[c] * u) / 10; dir[i] = (D.muroD[b] * v + D.muroD[c] * u) / 10;
    }
    /* O chão fora da pista, em faixas de 2 m a partir da berma: 2 relva, 3 gravilha, 4 asfalto pintado (muito rugoso). */
    const FX = 30, chao = [D.chaoE, D.chaoD].map(txt => {
      const o = new Uint8Array(M * FX).fill(2); let ant = "r";
      txt.split(",").forEach((q, j) => { ant = q || ant; let f = 0; ant.replace(/([rab])(\d*)/g, (_, c, m) => { const ate = m ? f + +m : FX; while (f < ate && f < FX) o[j * FX + f++] = c === "b" ? 3 : c === "a" ? 4 : 2; }); });
      return o;
    });
    return { id, D, nome: D.nome, n, ds, L, M, H, FX, x, y, z, tx, tz, k, sobe, lomba, meia, esq, dir, chao, CORRETOR, grelha: D.grelha[0], polo: D.grelha[1], partida: D.partida, giro: D.giro, curvas: D.curvas.map(c => ({ n: c[0], a: c[1], b: c[2], lado: c[3] })), pilotos: PILOTOS.map((p, j) => Object.assign({ arte: TEMPOS[id][j][0], ms: TEMPOS[id][j][1] }, p)) };
  }
  /* O que está a d metros do eixo na amostra i: 0 pista, 1 corretor, 2 relva, 3 gravilha, 4 asfalto pintado. */
  function solo(P, i, d) {
    const q = Math.abs(d) - P.meia[i]; if (q < .3) return 0; if (q < CORRETOR + .5) return 1;
    return P.chao[d < 0 ? 0 : 1][(Math.round(i * P.M / P.n) % P.M) * P.FX + Math.min(P.FX - 1, q / 2 | 0)];
  }

  /* ---------- O carro ----------
     Acelerações em m/s². A aderência cresce com o quadrado da velocidade, como num carro com asas. É um carro de jogo: agarra mais nas
     curvas lentas do que um verdadeiro, para virar logo e sair de lá depressa, e a volta fica no mesmo tempo da volta verdadeira. */
  const LA = 30, LB = .003, TA = 19, TB = .0032, MA = 14, MB = .0021, POT = 840, ARRASTO = .00116; /* de lado, a travar e a puxar: fixo + por v² */
  const RAIO = 7, CRUZA = .4, ESC = .06, ESCK = 9, TRODA = .045, TRODAV = .0002, TLADO = .05, VOL = 14, VOLV = 45; /* como responde: ver passo() */
  const LADO = v => LA + LB * v * v, TRAVA = v => TA + TB * v * v, TRACAO = v => MA + MB * v * v;
  const puxa = v => Math.min(TRACAO(v), POT / Math.max(v, 5));
  /* Por tipo de chão: aderência e travagem do próprio chão (fixa + por velocidade). Fora da pista nunca se ganha tempo: o chão
     agarra ou os travões travam, o que for mais, mas não se somam; senão, travar em cima da pintura compensava. */
  const ADERE = [1, .96, .5, .46, .88], AGARRA = [[0, 0], [0, 0], [2.5, .1], [3.2, .32], [5, .13]];
  /* Nas lombas o carro fica leve e nas covas pesado: quanto muda a aderência. */
  const peso = (lomba, v) => lim(1 + lomba * v * v * 1.7 / LADO(v), .62, 1.3);

  /* Um carro parado ou lançado: s (metros desde a meta, pode ser negativo), d (ao lado do eixo), v (velocidade). */
  function novo(s, d, v) {
    const P = pista(), i = ((Math.round(s / P.ds) % P.n) + P.n) % P.n, h = arco(P.tz[i], P.tx[i]);
    return { i, x: P.x[i] - P.tz[i] * d, z: P.z[i] + P.tx[i] * d, h, vx: P.tx[i] * v, vz: P.tz[i] * v, r: 0, vol: 0, ac: 0, tr: 0, desliza: 0, piso: 0, t: 0, s: i * P.ds, d, dist: s < 0 ? i * P.ds - P.L : i * P.ds, v, bate: 0, contra: false, voltas: 0, ms: 0, ax: 0, ay: 0 };
  }
  /* Um passo. m = { vol: -1 a 1, ac: 0 a 1, tr: 0 a 1, repor }. Quando o carro cruza a meta, c.ms fica com o tempo da volta (só nesse passo; senão é 0). */
  function passo(c, m) {
    const P = pista(), n = P.n, ds = P.ds; let i = c.i, h = c.h; c.bate = 0; c.ms = 0;
    if (m.repor) { c.x = P.x[i]; c.z = P.z[i]; h = arco(P.tz[i], P.tx[i]); c.vx = P.tx[i] * 5; c.vz = P.tz[i] * 5; c.r = c.vol = c.tr = c.desliza = 0; }
    /* Os comandos não saltam: o volante e os pedais levam um instante a chegar onde se pede. */
    const antes = c.v, rv = VOL * DT / (1 + antes / VOLV); let e = m.vol - c.vol, vol = c.vol, ac = c.ac, tr = c.tr;
    vol += e > rv ? rv : e < -rv ? -rv : e; e = m.ac - ac; ac += e > 6 * DT ? 6 * DT : e < -9 * DT ? -9 * DT : e; e = m.tr - tr; tr += e > 9 * DT ? 9 * DT : e < -12 * DT ? -12 * DT : e; c.vol = vol; c.ac = ac; c.tr = tr;
    roda(h); const fx = COS, fz = SEN; let vx = c.vx, vz = c.vz, vl = vx * fx + vz * fz, vt = vz * fx - vx * fz, tx = P.tx[i], tz = P.tz[i]; const v2 = vl * vl + vt * vt, v = Math.sqrt(v2), sentido = tx * fx + tz * fz;
    const g0 = ADERE[c.piso], ld = LA + LB * v2; let g = 1 + P.lomba[i] * v2 * 1.7 / ld; g = g0 * (g < .62 ? .62 : g > 1.3 ? 1.3 : g);
    /* Ao comprido: motor, travões, ar, chão e inclinação. O que os pneus gastam a virar falta para acelerar, e o que gastam a travar falta, em parte, para virar. */
    const gl = ld * g, gt = (TA + TB * v2) * g, vm = vl > 5 ? vl : 5, r1 = vl / RAIO, r2 = gl / vm; let motor = 0, vira = vol * (r1 < r2 ? r1 : r2);
    if (tr <= .1) { const w = vira / r2, pega = (MA + MB * vl * vl) * g * Math.sqrt(1 - .84 * w * w), pot = POT / vm; motor = ac * (pega < pot ? pega : pot); }
    const trava = tr * gt; let uso = (motor * .5 + trava) / gt; if (uso > 1) uso = 1; const livre = gl * Math.sqrt(1 - CRUZA * uso * uso);
    let a = motor - ARRASTO * vl * vl - trava - 9.8 * P.sobe[i] * sentido; if (ac < .1) a -= .8 + .02 * vl; if (g0 < 1 && vl > .5) { const q = AGARRA[c.piso][0] + AGARRA[c.piso][1] * vl; if (q > trava) a -= q - trava; }
    vl += a * DT; if (vl < 0) vl = 0;
    /* De lado: volante a fundo é a curva mais apertada que os pneus aguentam a esta velocidade. O nariz vira logo e os pneus trazem a velocidade atrás dele;
       a travar, o nariz continua a entrar na curva, mas a partir de um certo ângulo pára de rodar: o carro nunca faz pião. */
    const foge = (vira > 0 ? -vt : vt) / vm; if (foge > ESC) { const q = 1 - (foge - ESC) * ESCK; vira = q > 0 ? vira * q : 0; }
    let r = c.r; r += (vira - r) * (DT / (TRODA + TRODAV * vl)); c.r = r;
    const quer = -vt / TLADO, f = quer > livre ? livre : quer < -livre ? -livre : quer; vt += f * DT;
    let q0 = ((quer < 0 ? -quer : quer) / livre - 1.15) * .8; if (q0 > 1) q0 = 1; const q1 = c.desliza - 4 * DT; c.desliza = q0 > q1 ? (q0 > 0 ? q0 : 0) : q1 > 0 ? q1 : 0;
    vx = vl * fx - vt * fz; vz = vl * fz + vt * fx; h += r * DT; let x = c.x + vx * DT, z = c.z + vz * DT;
    /* Onde está: a projeção no eixo; se passou de meia amostra, muda-se para a vizinha. */
    let rx = x - P.x[i], rz = z - P.z[i], d = rz * tx - rx * tz, q = 1 - d * P.k[i], ao = (rx * tx + rz * tz) / (q > .2 ? q : .2);
    for (let j = 0; j < 3 && (ao > ds * .5 || ao < -ds * .5); j++) { i += ao > 0 ? 1 : -1; if (i === n) i = 0; else if (i < 0) i = n - 1; tx = P.tx[i]; tz = P.tz[i]; rx = x - P.x[i]; rz = z - P.z[i]; d = rz * tx - rx * tz; q = 1 - d * P.k[i]; ao = (rx * tx + rz * tz) / (q > .2 ? q : .2); }
    const s = i * ds + (ao > ds ? ds : ao < -ds ? -ds : ao); let ps = s - c.s; if (ps > P.L * .5) ps -= P.L; else if (ps < -P.L * .5) ps += P.L; c.i = i; c.s = s; const dist = c.dist + ps; c.dist = dist;
    const mx = P.dir[i] - CARRO, mn = CARRO - P.esq[i];
    if (d > mx || d < mn) { /* muro: empurra para dentro, tira velocidade e endireita o carro ao longo da pista */
      const fora = d > mx ? d - mx : d - mn, lado = fora > 0 ? 1 : -1; x += tz * fora; z -= tx * fora; d -= fora;
      let vn = vz * tx - vx * tz, vs = vx * tx + vz * tz;
      if (vn * lado > 0) { const b = vn * lado; c.bate = b; vs *= Math.max(.2, 1 - .02 * b) * (b > .5 ? .98 : .9985); vn = -vn * .2; vx = vs * tx - vn * tz; vz = vs * tz + vn * tx; }
      const cr = fx * tz - fz * tx, torce = sentido < 0 ? -cr : cr; if (torce * lado < 0) h += torce * 7 * DT;
    }
    const m0 = P.meia[i] + .3; c.d = d; c.piso = d < m0 && d > -m0 ? 0 : solo(P, i, d);
    const vf = Math.sqrt(vx * vx + vz * vz); c.x = x; c.z = z; c.h = h; c.vx = vx; c.vz = vz; c.v = vf; c.contra = sentido < -.2 && vf > 3; c.ax = (vf - antes) / DT; c.ay = f; c.t += DT;
    if (dist >= P.L) { /* meta: o tempo conta-se até ao milésimo, com o bocado de passo que já é da volta seguinte */
      const passou = Math.min(DT, (dist - P.L) / Math.max(1, vf)); c.ms = Math.max(1, Math.round((c.t - passou) * 1000)); c.t = passou; c.dist = dist - P.L; c.voltas++;
    } else if (c.voltas === 0 && dist >= 0) { c.t = Math.min(DT, dist / Math.max(1, vf)); c.voltas = 1; } /* entrada lançada: o relógio arranca na meta */
    return c;
  }

  /* ---------- Trajetória ideal e velocidade em cada sítio ----------
     A linha vem já calculada nos dados (a que dá a volta mais rápida), como outra curva suave; aqui mede-se onde ela
     cruza cada amostra da pista. A velocidade sai das mesmas contas do carro. */
  function ideal() {
    const P = pista(); if (P.vi) return P;
    const n = P.n, M = P.M, X = solta(P.D.lx), Z = solta(P.D.lz), li = P.linha = new Float64Array(n); let i = 0, da = 0, sa = -1e9;
    for (let g = -12; g < n + 12; g++) {
      const t = ((g + n) % n) * M / n, j = Math.floor(t), u = t - j, v = 1 - u, a = (j + M - 1) % M, b = j % M, c = (j + 1) % M, e = (j + 2) % M, p0 = v * v * v / 6, p1 = (3 * u * u * u - 6 * u * u + 4) / 6, p2 = (-3 * u * u * u + 3 * u * u + 3 * u + 1) / 6, p3 = u * u * u / 6;
      const x = X[a] * p0 + X[b] * p1 + X[c] * p2 + X[e] * p3, z = Z[a] * p0 + Z[b] * p1 + Z[c] * p2 + Z[e] * p3;
      if (g === -12) { let m = 1e9; for (let q = 0; q < n; q++) { const w = (x - P.x[q]) * (x - P.x[q]) + (z - P.z[q]) * (z - P.z[q]); if (w < m) { m = w; i = q > n / 2 ? q - n : q; } } }
      let ao = 0, d = 0; for (let r = 0; r < 9; r++) { const q = (i + n) % n, rx = x - P.x[q], rz = z - P.z[q]; d = rz * P.tx[q] - rx * P.tz[q]; ao = (rx * P.tx[q] + rz * P.tz[q]) / Math.max(.2, 1 - d * P.k[q]); if (ao > P.ds / 2) i++; else if (ao < -P.ds / 2) i--; else break; }
      const s = i + ao / P.ds; if (sa > -1e8) for (let q = Math.ceil(sa); q <= s; q++) li[(q + n) % n] = da + (d - da) * (q - sa) / Math.max(1e-6, s - sa); sa = s; da = d;
    }
    perfil(P); return P;
  }
  function perfil(P) {
    const n = P.n, li = P.linha, S = 4, lx = P.lx = new Float64Array(n), lz = P.lz = new Float64Array(n), kl = P.kl = new Float64Array(n), vi = P.vi = new Float64Array(n), dl = new Float64Array(n);
    for (let i = 0; i < n; i++) { lx[i] = P.x[i] - P.tz[i] * li[i]; lz[i] = P.z[i] + P.tx[i] * li[i]; }
    for (let i = 0; i < n; i++) {
      const a = (i + n - S) % n, b = (i + S) % n, x1 = lx[i] - lx[a], z1 = lz[i] - lz[a], x2 = lx[b] - lx[i], z2 = lz[b] - lz[i], x3 = lx[b] - lx[a], z3 = lz[b] - lz[a];
      kl[i] = 2 * (x1 * z2 - z1 * x2) / Math.sqrt((x1 * x1 + z1 * z1) * (x2 * x2 + z2 * z2) * (x3 * x3 + z3 * z3)); /* círculo por três pontos */
      const q = (i + 1) % n, ex = lx[q] - lx[i], ez = lz[q] - lz[i]; dl[i] = Math.sqrt(ex * ex + ez * ez);
      let v = 92; for (let r = 0; r < 6; r++) v = Math.min(92, Math.sqrt(LADO(v) * peso(P.lomba[i], v) * .97 / Math.max(1e-4, Math.abs(kl[i])))); vi[i] = v;
    }
    for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) { const v = vi[(i + 1) % n], p = peso(P.lomba[i], v), c = lim(Math.abs(kl[i]) * v * v / (LADO(v) * p), 0, 1), t = TRAVA(v) * p * .95 * Math.sqrt(Math.max(.04, 1 - c * c)) + ARRASTO * v * v + 9.8 * P.sobe[i]; vi[i] = Math.min(vi[i], Math.sqrt(v * v + 2 * t * dl[i])); }
    let T = 0;
    for (let r = 0; r < 2; r++) { T = 0; for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, v = vi[a], c = lim(Math.abs(kl[a]) * v * v / (LADO(v) * peso(P.lomba[a], v)), 0, 1); vi[i] = Math.min(vi[i], Math.sqrt(Math.max(9, v * v + 2 * (puxa(v) * Math.sqrt(Math.max(.05, 1 - c * c)) - ARRASTO * v * v - 9.8 * P.sobe[a]) * dl[a]))); T += dl[a] * 2 / (v + vi[i]); } }
    P.melhor = T; return T;
  }

  /* ---------- Pilotos da casa: guiam o mesmo carro pela trajetória ideal, cada um com o seu à-vontade (arte) ----------
     TEMPOS traz, para cada circuito e pela mesma ordem, a arte de cada um e o tempo que faz com esta física (ms); se ela mudar, testes/bolide.teste.mjs avisa.
     Com "lado", em vez da trajetória ideal segue a pista a essa distância do meio. */
  const PILOTOS = [{ id: "jorge", nome: "Jorge Russo", medalha: "Bronze" }, { id: "carlos", nome: "Carlos do Clero", medalha: "Prata" }, { id: "luis", nome: "Luís Hamiltão", medalha: "Ouro" }, { id: "valter", nome: "Valter Botas", medalha: "Azulejo" }];
  const TEMPOS = {
    barlavento: [[.763055, 95150], [.85021, 85782], [.930445, 78750], [.959432, 76466]],
    linha: [[.763055, 89447], [.85021, 80654], [.930445, 74014], [.959432, 71899]],
    tropico: [[.763055, 86277], [.85021, 77806], [.930445, 71386], [.959432, 69330]]
  };
  const CMD = { vol: 0, ac: 0, tr: 0, repor: false };
  const frente = c => (c.i + Math.round((5 + c.v * .2) / pista().ds)) % pista().n; /* o ponto da pista para onde se olha */
  function piloto(c, arte, lado) {
    const P = ideal(), n = P.n, a = frente(c), livre = lado === undefined, ax = (livre ? P.lx[a] : P.x[a] - P.tz[a] * lado) - c.x, az = (livre ? P.lz[a] : P.z[a] + P.tx[a] * lado) - c.z, m = ax * ax + az * az; roda(c.h);
    const kq = 2 * (COS * az - SEN * ax) / m, v = Math.max(4, c.v), kx = Math.min(1 / RAIO, LADO(v) * peso(P.lomba[c.i], v) / (v * v)); /* perseguição pura: a curva que leva ao ponto da frente */
    const e = P.vi[(c.i + Math.round(c.v * .05 / P.ds)) % n] * arte - c.v;
    return comando(lim(kq / kx, -1, 1), e < -.5 ? 0 : lim(e * .5 + .6, 0, 1), e < -.5 ? lim(-e * .25, 0, 1) : 0);
  }

  /* ---------- Comandos gravados ----------
     Volante em 121 posições, acelerador e travão em 5: um número até 3024, dois caracteres. "Repor o carro" é o 3025.
     Ao guiar, os comandos arredondam-se primeiro, para a repetição ser exata. Pela mesma razão, no passo em que se volta à pista o volante vai a direito e
     o pé no acelerador, seja o que for que se esteja a carregar: no 3025 não cabe mais nada, e uma volta que não se repita igual é recusada pelo ranking. */
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function comando(vol, ac, tr, repor) { if (repor) { vol = tr = 0; ac = 1; } CMD.vol = Math.round(lim(vol, -1, 1) * 60) / 60; CMD.ac = Math.round(lim(ac, 0, 1) * 4) / 4; CMD.tr = Math.round(lim(tr, 0, 1) * 4) / 4; CMD.repor = !!repor; return CMD; }
  const codigo = m => m.repor ? 3025 : Math.round(m.vol * 60) + 60 + 121 * (Math.round(m.ac * 4) + 5 * Math.round(m.tr * 4));
  function decifra(q) { if (q === 3025) return comando(0, 1, 0, true); const v = q % 121, r = (q - v) / 121; return comando((v - 60) / 60, r % 5 / 4, Math.floor(r / 5) / 4); }
  const escreve = a => { let o = ""; for (let i = 0; i < a.length; i++) o += B64[a[i] >> 6] + B64[a[i] & 63]; return o; };
  function le(txt) {
    if (typeof txt !== "string" || txt.length % 2 || txt.length > 60000 || !/^[\w-]*$/.test(txt)) return null;
    const o = new Uint16Array(txt.length / 2), c = q => q === 95 ? 63 : q > 96 ? q - 71 : q > 64 ? q - 65 : q === 45 ? 62 : q + 4;
    for (let i = 0; i < o.length; i++) { o[i] = c(txt.charCodeAt(2 * i)) << 6 | c(txt.charCodeAt(2 * i + 1)); if (o[i] > 3025) return null; }
    return o;
  }
  /* O estado do carro ao cruzar a meta, para a volta se poder repetir a partir daí. */
  const CAMPOS = ["x", "z", "h", "vx", "vz", "r", "vol", "ac", "tr", "desliza"];
  const estado = c => CAMPOS.map(k => c[k]);
  const V_META = 92; /* mais do que isto na linha de meta não é possível */
  function carro(e) {
    if (!Array.isArray(e) || e.length !== CAMPOS.length || !e.every(q => typeof q === "number" && isFinite(q))) return null;
    const P = pista(), c = novo(0, 0, 0); CAMPOS.forEach((k, j) => { c[k] = e[j]; });
    let i = 0, dm = 1e9; for (let j = -3; j <= 3; j++) { const q = (j + P.n) % P.n, m = (c.x - P.x[q]) * (c.x - P.x[q]) + (c.z - P.z[q]) * (c.z - P.z[q]); if (m < dm) { dm = m; i = q; } }
    c.i = i; const rx = c.x - P.x[i], rz = c.z - P.z[i]; c.d = rz * P.tx[i] - rx * P.tz[i]; c.v = Math.sqrt(c.vx * c.vx + c.vz * c.vz);
    c.s = i * P.ds + lim((rx * P.tx[i] + rz * P.tz[i]) / Math.max(.2, 1 - c.d * P.k[i]), -P.ds, P.ds); if (c.s > P.L / 2) c.s -= P.L;
    c.dist = c.s; c.t = Math.min(DT, c.dist / Math.max(1, c.v)); c.piso = solo(P, i, c.d); c.voltas = 1; roda(c.h);
    const vai = c.vx * P.tx[i] + c.vz * P.tz[i];
    if (c.dist < 0 || c.dist > c.v * DT * 1.05 + .01 || Math.abs(c.d) > P.meia[i] + CORRETOR + 3 || c.v > V_META || vai < c.v * .8 || COS * P.tx[i] + SEN * P.tz[i] < .8) return null;
    if (Math.abs(c.r) > 3 || Math.abs(c.vol) > 1 || c.ac < 0 || c.ac > 1 || c.tr < 0 || c.tr > 1 || c.desliza < 0 || c.desliza > 1 || Math.abs(c.h) > 1e4) return null;
    return c;
  }
  /* Repete uma volta: o estado na meta e os comandos. Devolve { ms, parciais } ou { erro }. */
  const PARCIAIS = [1 / 3, 2 / 3];
  function repetir(b, cada) {
    const c = carro(b && b.e), g = le(b && b.log), P = pista(); if (!c) return { erro: "partida" }; if (!g || g.length < 60 * 50) return { erro: "comandos" };
    const parciais = []; let f = 0;
    for (let k = 0; k < g.length; k++) {
      passo(c, decifra(g[k])); if (cada) cada(c);
      if (f < 2 && c.dist >= PARCIAIS[f] * P.L) { parciais.push(Math.round(c.t * 1000)); f++; }
      if (c.ms) return k >= g.length - 1 ? { ms: c.ms, parciais, v: c.v } : { erro: "comandos a mais" };
    }
    return { erro: "por acabar" };
  }

  /* A entrada lançada: o piloto automático traz o carro da última curva até perto da meta, sempre da mesma maneira. */
  function lancado() { const P = ideal(), s = P.partida[0], i = Math.round((P.L + s) / P.ds); return novo(s, P.linha[i], P.vi[i] * .93); }

  LG.bolide = { DT, HZ, PI, usa, pista, ideal, perfil, solo, novo, lancado, passo, frente, piloto, comando, codigo, decifra, escreve, le, estado, carro, repetir, arco, PILOTOS, PARCIAIS, TRAVA, LADO, ARRASTO, puxa, peso };
  if (typeof module !== "undefined" && module.exports) module.exports = LG.bolide;
})(typeof globalThis !== "undefined" ? globalThis : this);
